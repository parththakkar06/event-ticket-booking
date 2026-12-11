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
    headers = auth_headers((await register_admin(client, app))["access_token"])
    response = await client.post("/api/events", json=event_payload(**overrides), headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


async def book(client: AsyncClient, event_id: str, tickets: int, token: str) -> Any:
    response = await client.post(
        f"/api/events/{event_id}/book", json={"tickets": tickets}, headers=auth_headers(token)
    )
    assert response.status_code == 201, response.text
    return response.json()


async def cancel(client: AsyncClient, booking_id: str, token: str) -> Any:
    return await client.post(f"/api/bookings/{booking_id}/cancel", headers=auth_headers(token))


async def seats_left(app: FastAPI, event_id: str) -> int:
    document = await app.state.database["events"].find_one({"_id": ObjectId(event_id)})
    assert document is not None
    seats: int = document["seats_available"]
    return seats


async def test_cancel_a_booking(client: AsyncClient, app: FastAPI, clock: FrozenClock) -> None:
    event = await create_event(client, app)  # 120 seats
    user = await register_user(client)
    booking = await book(client, event["id"], 2, user["access_token"])
    clock.advance(timedelta(minutes=5))

    response = await cancel(client, booking["id"], user["access_token"])

    assert response.status_code == 200, response.text
    assert response.json() == {
        **booking,
        "status": "cancelled",
        "cancelled_at": "2026-12-11T10:05:00Z",
        "can_cancel": False,
    }
    assert await seats_left(app, event["id"]) == 120


@pytest.mark.parametrize("booking_id", ["6b1c2d63cb54e8327f1f9d5c", "not-an-object-id"])
async def test_cancel_an_unknown_or_malformed_booking_returns_404(
    client: AsyncClient, booking_id: str
) -> None:
    user = await register_user(client)

    response = await cancel(client, booking_id, user["access_token"])

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "BOOKING_NOT_FOUND"


@pytest.mark.parametrize("canceller", ["other-user", "admin"])
async def test_cancel_another_users_booking_returns_403(
    client: AsyncClient, app: FastAPI, canceller: str
) -> None:
    event = await create_event(client, app)
    owner = await register_user(client, email="owner@example.com")
    booking = await book(client, event["id"], 2, owner["access_token"])
    if canceller == "admin":
        token = await login(client, "admin@example.com")
    else:
        token = (await register_user(client, email="other@example.com"))["access_token"]

    response = await cancel(client, booking["id"], token)

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "NOT_BOOKING_OWNER"
    stored = await app.state.database["bookings"].find_one({"_id": ObjectId(booking["id"])})
    assert stored is not None
    assert stored["status"] == "confirmed"
    assert await seats_left(app, event["id"]) == 118


async def test_cancel_twice_returns_409_and_returns_seats_once(
    client: AsyncClient, app: FastAPI
) -> None:
    event = await create_event(client, app)
    user = await register_user(client)
    booking = await book(client, event["id"], 2, user["access_token"])
    first = await cancel(client, booking["id"], user["access_token"])
    assert first.status_code == 200

    response = await cancel(client, booking["id"], user["access_token"])

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "BOOKING_ALREADY_CANCELLED"
    assert await seats_left(app, event["id"]) == 120


async def test_cancel_after_the_event_started_returns_409(
    client: AsyncClient, app: FastAPI, clock: FrozenClock
) -> None:
    event = await create_event(client, app)  # starts 2026-12-20 13:30 UTC
    user = await register_user(client)
    booking = await book(client, event["id"], 2, user["access_token"])
    # Exactly at the start counts as started (A7); log in again after the jump.
    clock.advance(timedelta(days=9, hours=3, minutes=30))
    token = await login(client, user["user"]["email"])

    response = await cancel(client, booking["id"], token)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_ALREADY_STARTED"
    stored = await app.state.database["bookings"].find_one({"_id": ObjectId(booking["id"])})
    assert stored is not None
    assert stored["status"] == "confirmed"
    assert await seats_left(app, event["id"]) == 118


@pytest.mark.parametrize(
    ("method", "path"),
    [("GET", "/api/bookings/me"), ("POST", "/api/bookings/6b1c2d63cb54e8327f1f9d5c/cancel")],
    ids=["my-bookings", "cancel"],
)
async def test_booking_routes_without_a_token_return_401(
    client: AsyncClient, method: str, path: str
) -> None:
    response = await client.request(method, path)

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHENTICATED"
