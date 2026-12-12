from datetime import timedelta
from typing import Any

import pytest
from bson import ObjectId
from fastapi import FastAPI
from httpx import AsyncClient

from tests.clock import FrozenClock
from tests.integration.factories import (
    auth_headers,
    event_payload,
    login,
    register_admin,
    register_user,
)


async def create_event(client: AsyncClient, app: FastAPI, **overrides: Any) -> Any:
    admin_headers = auth_headers((await register_admin(client, app))["access_token"])
    response = await client.post(
        "/api/events", json=event_payload(**overrides), headers=admin_headers
    )
    assert response.status_code == 201, response.text
    return response.json()


async def seats_left(app: FastAPI, event_id: str) -> int:
    document = await app.state.database["events"].find_one({"_id": ObjectId(event_id)})
    assert document is not None
    seats: int = document["seats_available"]
    return seats


async def test_book_two_tickets(client: AsyncClient, app: FastAPI) -> None:
    event = await create_event(client, app)  # 120 seats at 450000 paise
    user = await register_user(client)

    response = await client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 2},
        headers=auth_headers(user["access_token"]),
    )

    assert response.status_code == 201, response.text
    booking = response.json()
    assert booking == {
        "id": booking["id"],
        "event_id": event["id"],
        "event": {
            "code": "COLDPLAY-MUM-26",
            "name": "Coldplay: Music of the Spheres",
            "venue": "DY Patil Stadium, Navi Mumbai",
            "category": "concert",
            "starts_at": "2026-12-20T13:30:00Z",
        },
        "tickets": 2,
        "unit_price_paise": 450000,
        "total_price_paise": 900000,
        "status": "confirmed",
        "booked_at": "2026-12-11T10:00:00Z",  # the frozen clock's now
        "cancelled_at": None,
        "can_cancel": True,
    }
    assert await seats_left(app, event["id"]) == 118
    stored = await app.state.database["bookings"].find_one({"_id": ObjectId(booking["id"])})
    assert stored is not None
    assert stored["user_id"] == ObjectId(user["user"]["id"])


async def book(client: AsyncClient, event_id: str, body: Any, token: str) -> Any:
    return await client.post(f"/api/events/{event_id}/book", json=body, headers=auth_headers(token))


@pytest.mark.parametrize("tickets", [0, -1, 100_001])
async def test_an_out_of_range_ticket_count_returns_422(
    client: AsyncClient, app: FastAPI, tickets: int
) -> None:
    event = await create_event(client, app)
    user = await register_user(client)

    response = await book(client, event["id"], {"tickets": tickets}, user["access_token"])

    assert response.status_code == 422
    assert [d["field"] for d in response.json()["error"]["details"]] == ["tickets"]
    assert await seats_left(app, event["id"]) == 120


@pytest.mark.parametrize(
    "body",
    [{"tickets": 2.5}, {"tickets": "2"}, {"tickets": True}, {}],
    ids=["fraction", "string", "boolean", "missing"],
)
async def test_tickets_that_are_not_a_json_integer_return_422(
    client: AsyncClient, app: FastAPI, body: dict[str, Any]
) -> None:
    event = await create_event(client, app)
    user = await register_user(client)

    response = await book(client, event["id"], body, user["access_token"])

    assert response.status_code == 422
    assert [d["field"] for d in response.json()["error"]["details"]] == ["tickets"]
    assert await seats_left(app, event["id"]) == 120


async def test_more_tickets_than_seats_returns_409(client: AsyncClient, app: FastAPI) -> None:
    event = await create_event(client, app, seats_available=3)
    user = await register_user(client)

    response = await book(client, event["id"], {"tickets": 4}, user["access_token"])

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "INSUFFICIENT_SEATS"
    assert await seats_left(app, event["id"]) == 3
    assert await app.state.database["bookings"].count_documents({}) == 0


async def test_booking_a_sold_out_event_returns_409(client: AsyncClient, app: FastAPI) -> None:
    event = await create_event(client, app, seats_available=2)
    first = await register_user(client, email="first@example.com")
    second = await register_user(client, email="second@example.com")
    sold_out = await book(client, event["id"], {"tickets": 2}, first["access_token"])
    assert sold_out.status_code == 201

    response = await book(client, event["id"], {"tickets": 1}, second["access_token"])

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "INSUFFICIENT_SEATS"
    assert await seats_left(app, event["id"]) == 0


@pytest.mark.parametrize("event_id", ["6b1c2d63cb54e8327f1f9d5c", "not-an-object-id"])
async def test_booking_an_unknown_event_returns_404(
    client: AsyncClient, app: FastAPI, event_id: str
) -> None:
    user = await register_user(client)

    response = await book(client, event_id, {"tickets": 1}, user["access_token"])

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "EVENT_NOT_FOUND"
    assert await app.state.database["bookings"].count_documents({}) == 0


async def test_booking_a_started_event_returns_409(
    client: AsyncClient, app: FastAPI, clock: FrozenClock
) -> None:
    event = await create_event(client, app)  # starts 2026-12-20 13:30 UTC
    user = await register_user(client)
    # Exactly at the start counts as started (A7). The jump also expires the
    # first token, so log in again.
    clock.advance(timedelta(days=9, hours=3, minutes=30))
    token = await login(client, user["user"]["email"])

    response = await book(client, event["id"], {"tickets": 1}, token)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_ALREADY_STARTED"
    assert await seats_left(app, event["id"]) == 120
    assert await app.state.database["bookings"].count_documents({}) == 0


async def test_a_later_price_change_does_not_change_the_booking(
    client: AsyncClient, app: FastAPI
) -> None:
    event = await create_event(client, app)  # 450000 paise
    user = await register_user(client)
    booked = await book(client, event["id"], {"tickets": 2}, user["access_token"])
    admin_token = await login(client, "admin@example.com")
    new_details = {
        k: v for k, v in event_payload(price_paise=999_000).items() if k != "seats_available"
    }

    updated = await client.put(
        f"/api/events/{event['id']}", json=new_details, headers=auth_headers(admin_token)
    )

    assert updated.json()["price_paise"] == 999_000
    stored = await app.state.database["bookings"].find_one({"_id": ObjectId(booked.json()["id"])})
    assert stored is not None
    assert (stored["unit_price_paise"], stored["total_price_paise"]) == (450_000, 900_000)


async def test_an_admin_can_book(client: AsyncClient, app: FastAPI) -> None:
    event = await create_event(client, app)
    admin_token = await login(client, "admin@example.com")

    response = await book(client, event["id"], {"tickets": 1}, admin_token)

    assert response.status_code == 201
    assert await seats_left(app, event["id"]) == 119


async def test_booking_without_a_token_returns_401(client: AsyncClient, app: FastAPI) -> None:
    event = await create_event(client, app)

    response = await client.post(f"/api/events/{event['id']}/book", json={"tickets": 1})

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHENTICATED"
    assert await seats_left(app, event["id"]) == 120


async def test_an_event_update_refreshes_booking_snapshots_but_not_prices(
    client: AsyncClient, app: FastAPI
) -> None:
    event = await create_event(client, app)
    user = await register_user(client)
    booked = await book(client, event["id"], {"tickets": 2}, user["access_token"])
    admin_token = await login(client, "admin@example.com")
    changes = event_payload(
        code="COLDPLAY-ENCORE",
        name="Coldplay: Encore",
        venue="Wankhede Stadium, Mumbai",
        category="conference",
        starts_at="2026-12-21T14:30:00Z",
        price_paise=999_000,
    )
    del changes["seats_available"]

    await client.put(f"/api/events/{event['id']}", json=changes, headers=auth_headers(admin_token))

    stored = await app.state.database["bookings"].find_one({"_id": ObjectId(booked.json()["id"])})
    assert stored is not None
    assert stored["event"]["code"] == "COLDPLAY-ENCORE"
    assert stored["event"]["name"] == "Coldplay: Encore"
    assert stored["event"]["venue"] == "Wankhede Stadium, Mumbai"
    assert stored["event"]["category"] == "conference"
    assert stored["event"]["starts_at"].isoformat() == "2026-12-21T14:30:00+00:00"
    assert (stored["unit_price_paise"], stored["total_price_paise"]) == (450_000, 900_000)
