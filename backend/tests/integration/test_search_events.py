from datetime import timedelta
from typing import Any

import pytest
from fastapi import FastAPI
from httpx import AsyncClient

from tests.clock import FrozenClock
from tests.integration.factories import auth_headers, event_payload, register_admin, register_user

# Upcoming events relative to the frozen clock (2026-12-11 10:00 UTC).
EVENTS: list[dict[str, Any]] = [
    {
        "code": "COLDPLAY",
        "name": "Coldplay: Music of the Spheres",
        "venue": "DY Patil Stadium, Navi Mumbai",
        "category": "concert",
        "starts_at": "2026-12-20T13:30:00Z",
        "price_paise": 450000,
    },
    {
        "code": "PYCON",
        "name": "PyCon India",
        "venue": "NIMHANS Convention Centre, Bengaluru",
        "category": "conference",
        "starts_at": "2026-12-14T04:00:00Z",
        "price_paise": 150000,
    },
    {
        "code": "IPL-FINAL",
        "name": "IPL Final",
        "venue": "Wankhede Stadium, Mumbai",
        "category": "sports",
        "starts_at": "2026-12-27T14:00:00Z",
        "price_paise": 250000,
    },
    {
        "code": "HAMLET",
        "name": "Hamlet",
        "venue": "Prithvi Theatre, Mumbai",
        "category": "theatre",
        "starts_at": "2026-12-18T14:30:00Z",
        "price_paise": 0,
    },
]


async def search(
    client: AsyncClient, app: FastAPI, query: str, extra: list[dict[str, Any]] | None = None
) -> list[str]:
    """Create EVENTS (and any extra ones), then return the codes a user's search finds,
    in order."""
    admin_headers = auth_headers((await register_admin(client, app))["access_token"])
    for overrides in EVENTS + (extra or []):
        created = await client.post(
            "/api/events", json=event_payload(**overrides), headers=admin_headers
        )
        assert created.status_code == 201, created.text
    user_headers = auth_headers((await register_user(client))["access_token"])

    response = await client.get(f"/api/events/search?{query}", headers=user_headers)

    assert response.status_code == 200, response.text
    return [event["code"] for event in response.json()["items"]]


async def test_search_by_partial_name_ignoring_case(client: AsyncClient, app: FastAPI) -> None:
    assert await search(client, app, "name=cOLDp") == ["COLDPLAY"]


async def test_search_by_venue(client: AsyncClient, app: FastAPI) -> None:
    assert await search(client, app, "venue=MUMBAI") == ["HAMLET", "COLDPLAY", "IPL-FINAL"]


async def test_search_by_category(client: AsyncClient, app: FastAPI) -> None:
    assert await search(client, app, "category=sports") == ["IPL-FINAL"]


async def test_search_by_an_unknown_category_returns_422(client: AsyncClient) -> None:
    user_headers = auth_headers((await register_user(client))["access_token"])

    response = await client.get("/api/events/search?category=opera", headers=user_headers)

    assert response.status_code == 422
    assert [d["field"] for d in response.json()["error"]["details"]] == ["category"]


async def test_search_by_date_range_includes_both_ends(client: AsyncClient, app: FastAPI) -> None:
    # Hamlet starts exactly at date_from and Coldplay exactly at date_to.
    query = "date_from=2026-12-18T14:30:00Z&date_to=2026-12-20T13:30:00Z"

    assert await search(client, app, query) == ["HAMLET", "COLDPLAY"]


async def test_search_by_price_range_in_paise(client: AsyncClient, app: FastAPI) -> None:
    # PyCon costs exactly the minimum and the IPL final exactly the maximum.
    query = "min_price_paise=150000&max_price_paise=250000"

    assert await search(client, app, query) == ["PYCON", "IPL-FINAL"]


async def test_several_filters_combine_with_and(client: AsyncClient, app: FastAPI) -> None:
    # Mumbai alone: Hamlet, Coldplay, IPL final. At most 300000: Hamlet, PyCon, IPL final.
    query = "venue=mumbai&max_price_paise=300000"

    assert await search(client, app, query) == ["HAMLET", "IPL-FINAL"]


async def test_regex_characters_in_a_name_are_matched_literally(
    client: AsyncClient, app: FastAPI
) -> None:
    regex_named = {"code": "REGEX-TALK", "name": "Why .* matches everything"}

    # As a regex, ".*" would match all five names; literally, only one has it.
    assert await search(client, app, "name=.*", extra=[regex_named]) == ["REGEX-TALK"]


async def test_an_operator_shaped_parameter_is_ignored(client: AsyncClient, app: FastAPI) -> None:
    # Unknown parameters are ignored (04 §5), so this is an unfiltered search,
    # not {"name": {"$ne": "x"}} reaching the database.
    assert await search(client, app, "name[$ne]=x") == ["PYCON", "HAMLET", "COLDPLAY", "IPL-FINAL"]


@pytest.mark.parametrize(
    ("query", "field"),
    [
        pytest.param(
            "date_from=2026-12-20T00:00:00Z&date_to=2026-12-19T00:00:00Z",
            "date_to",
            id="inverted-dates",
        ),
        pytest.param(
            "min_price_paise=500&max_price_paise=499", "max_price_paise", id="inverted-prices"
        ),
        pytest.param("min_price_paise=-1", "min_price_paise", id="negative-min-price"),
        pytest.param("max_price_paise=-1", "max_price_paise", id="negative-max-price"),
        pytest.param("min_price_paise=10000001", "min_price_paise", id="huge-min-price"),
        pytest.param("max_price_paise=10000001", "max_price_paise", id="huge-max-price"),
        pytest.param("date_from=1999-12-31T00:00:00Z", "date_from", id="date-from-too-early"),
        # These two can't even be converted to UTC: the result has no valid year.
        pytest.param("date_from=0001-01-01T00:00:00%2B05:30", "date_from", id="date-from-year-1"),
        pytest.param("date_to=9999-12-31T23:59:59-05:00", "date_to", id="date-to-year-9999"),
        pytest.param("name=" + "x" * 101, "name", id="long-name"),
        pytest.param("name=%00", "name", id="nul-in-name"),
        pytest.param("venue=" + "x" * 101, "venue", id="long-venue"),
    ],
)
async def test_out_of_range_filters_return_422(client: AsyncClient, query: str, field: str) -> None:
    user_headers = auth_headers((await register_user(client))["access_token"])

    response = await client.get(f"/api/events/search?{query}", headers=user_headers)

    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "VALIDATION_ERROR"
    assert [detail["field"] for detail in error["details"]] == [field]


async def test_search_never_returns_past_events(
    client: AsyncClient, app: FastAPI, clock: FrozenClock
) -> None:
    admin_headers = auth_headers((await register_admin(client, app))["access_token"])
    for code, starts_at in [
        ("STARTED", "2026-12-11T10:30:00Z"),
        ("UPCOMING", "2026-12-12T10:00:00Z"),
    ]:
        created = await client.post(
            "/api/events",
            json=event_payload(code=code, starts_at=starts_at),
            headers=admin_headers,
        )
        assert created.status_code == 201
    user_headers = auth_headers((await register_user(client))["access_token"])
    clock.advance(timedelta(minutes=45))  # STARTED began 15 minutes ago

    response = await client.get(
        "/api/events/search?date_from=2026-12-01T00:00:00Z", headers=user_headers
    )

    assert [event["code"] for event in response.json()["items"]] == ["UPCOMING"]
