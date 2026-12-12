from datetime import timedelta
from typing import Any

import pytest
from fastapi import FastAPI
from httpx import AsyncClient

from tests.clock import FrozenClock
from tests.integration.factories import auth_headers, event_payload, register_admin, register_user


async def create_events(client: AsyncClient, app: FastAPI, *events: dict[str, Any]) -> None:
    headers = auth_headers((await register_admin(client, app))["access_token"])
    for overrides in events:
        response = await client.post(
            "/api/events", json=event_payload(**overrides), headers=headers
        )
        assert response.status_code == 201, response.text


async def test_list_returns_only_upcoming_events_by_start_then_code(
    client: AsyncClient, app: FastAPI, clock: FrozenClock
) -> None:
    # The frozen clock reads 2026-12-11 10:00 UTC.
    await create_events(
        client,
        app,
        {"code": "LATE", "starts_at": "2026-12-25T10:00:00Z"},
        {"code": "SOON-B", "starts_at": "2026-12-15T10:00:00Z"},
        {"code": "SOON-A", "starts_at": "2026-12-15T10:00:00Z"},
        {"code": "STARTED", "starts_at": "2026-12-11T10:30:00Z"},
    )
    user_headers = auth_headers((await register_user(client))["access_token"])
    # STARTED is now 15 minutes in the past; the token is still valid.
    clock.advance(timedelta(minutes=45))

    response = await client.get("/api/events", headers=user_headers)

    assert response.status_code == 200
    page = response.json()
    assert [event["code"] for event in page["items"]] == ["SOON-A", "SOON-B", "LATE"]
    assert (page["total"], page["limit"], page["offset"]) == (3, 20, 0)


async def test_sold_out_events_are_listed_with_zero_seats(
    client: AsyncClient, app: FastAPI
) -> None:
    await create_events(client, app, {"code": "SOLD-OUT"})
    # Bookings arrive in Phase 5; until then, sell the event out in the store.
    await app.state.database["events"].update_one(
        {"code": "SOLD-OUT"}, {"$set": {"seats_available": 0}}
    )
    user_headers = auth_headers((await register_user(client))["access_token"])

    response = await client.get("/api/events", headers=user_headers)

    assert [(e["code"], e["seats_available"]) for e in response.json()["items"]] == [
        ("SOLD-OUT", 0)
    ]


async def test_list_without_a_token_returns_401(client: AsyncClient) -> None:
    response = await client.get("/api/events")

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHENTICATED"


async def test_limit_and_offset_page_through_the_list(client: AsyncClient, app: FastAPI) -> None:
    await create_events(
        client,
        app,
        *(
            {"code": f"EVENT-{day}", "starts_at": f"2026-12-{day}T10:00:00Z"}
            for day in range(20, 25)
        ),
    )
    user_headers = auth_headers((await register_user(client))["access_token"])

    response = await client.get("/api/events?limit=2&offset=2", headers=user_headers)

    page = response.json()
    assert [event["code"] for event in page["items"]] == ["EVENT-22", "EVENT-23"]
    assert (page["total"], page["limit"], page["offset"]) == (5, 2, 2)


@pytest.mark.parametrize(
    ("query", "field"),
    [
        ("limit=0", "limit"),
        ("limit=51", "limit"),
        ("offset=-1", "offset"),
        ("offset=100001", "offset"),
    ],
)
async def test_out_of_range_paging_returns_422(client: AsyncClient, query: str, field: str) -> None:
    user_headers = auth_headers((await register_user(client))["access_token"])

    response = await client.get(f"/api/events?{query}", headers=user_headers)

    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "VALIDATION_ERROR"
    assert [detail["field"] for detail in error["details"]] == [field]
