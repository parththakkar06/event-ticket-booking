from typing import Any

from fastapi import FastAPI
from httpx import AsyncClient

from tests.integration.factories import auth_headers, event_payload, register_admin, register_user


def update_payload(**overrides: Any) -> dict[str, Any]:
    """A valid PUT body: every editable field, and never seats_available (A8)."""
    payload = event_payload(
        code="coldplay-mum-27",
        name="Coldplay: Encore",
        venue="Wankhede Stadium, Mumbai",
        category="conference",
        starts_at="2026-12-21T20:00:00+05:30",
        price_paise=500000,
    )
    del payload["seats_available"]
    payload.update(overrides)
    return payload


async def create_event(client: AsyncClient, headers: dict[str, str], **overrides: Any) -> Any:
    response = await client.post("/api/events", json=event_payload(**overrides), headers=headers)
    assert response.status_code == 201
    return response.json()


async def test_admin_updates_an_event(client: AsyncClient, app: FastAPI) -> None:
    headers = auth_headers((await register_admin(client, app))["access_token"])
    event = await create_event(client, headers)

    response = await client.put(
        f"/api/events/{event['id']}", json=update_payload(), headers=headers
    )

    assert response.status_code == 200
    assert response.json() == {
        "id": event["id"],
        "code": "COLDPLAY-MUM-27",
        "name": "Coldplay: Encore",
        "venue": "Wankhede Stadium, Mumbai",
        "category": "conference",
        "starts_at": "2026-12-21T14:30:00Z",
        "price_paise": 500000,
        "seats_available": 120,
    }


async def test_update_with_seats_available_returns_422(client: AsyncClient, app: FastAPI) -> None:
    headers = auth_headers((await register_admin(client, app))["access_token"])
    event = await create_event(client, headers)

    response = await client.put(
        f"/api/events/{event['id']}", json=update_payload(seats_available=500), headers=headers
    )

    assert response.status_code == 422
    assert [d["field"] for d in response.json()["error"]["details"]] == ["seats_available"]
    document = await app.state.database["events"].find_one({})
    assert document is not None
    assert (document["seats_available"], document["name"]) == (120, event["name"])


async def test_non_admin_update_returns_403(client: AsyncClient, app: FastAPI) -> None:
    admin_headers = auth_headers((await register_admin(client, app))["access_token"])
    event = await create_event(client, admin_headers)
    user_headers = auth_headers((await register_user(client))["access_token"])

    response = await client.put(
        f"/api/events/{event['id']}", json=update_payload(), headers=user_headers
    )

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "ADMIN_ONLY"
    document = await app.state.database["events"].find_one({})
    assert document is not None
    assert document["name"] == event["name"]


async def test_update_to_another_events_code_returns_409(client: AsyncClient, app: FastAPI) -> None:
    headers = auth_headers((await register_admin(client, app))["access_token"])
    await create_event(client, headers, code="FIRST-EVENT")
    second = await create_event(client, headers, code="SECOND-EVENT")

    response = await client.put(
        f"/api/events/{second['id']}", json=update_payload(code="first-event"), headers=headers
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_CODE_TAKEN"
    document = await app.state.database["events"].find_one({"code": "SECOND-EVENT"})
    assert document is not None


async def test_update_keeping_its_own_code_succeeds(client: AsyncClient, app: FastAPI) -> None:
    headers = auth_headers((await register_admin(client, app))["access_token"])
    event = await create_event(client, headers, code="SAME-CODE")

    response = await client.put(
        f"/api/events/{event['id']}", json=update_payload(code="same-code"), headers=headers
    )

    assert response.status_code == 200
    assert response.json()["code"] == "SAME-CODE"
