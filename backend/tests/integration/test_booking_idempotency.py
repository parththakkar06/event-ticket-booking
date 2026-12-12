import asyncio
from collections import Counter
from typing import Any

import pytest
from bson import ObjectId
from fastapi import FastAPI
from httpx import AsyncClient

from app.api.dependencies import get_booking_repository
from app.domain.models import Booking
from app.infrastructure.mongo.booking_repository import MongoBookingRepository
from tests.integration.factories import (
    auth_headers,
    event_payload,
    login,
    register_admin,
    register_user,
)


async def create_event(client: AsyncClient, app: FastAPI, **overrides: Any) -> str:
    admin = await register_admin(client, app)
    response = await client.post(
        "/api/events", json=event_payload(**overrides), headers=auth_headers(admin["access_token"])
    )
    event_id: str = response.json()["id"]
    return event_id


async def book(client: AsyncClient, event_id: str, tickets: int, token: str, key: str) -> Any:
    return await client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": tickets},
        headers={**auth_headers(token), "Idempotency-Key": key},
    )


async def seats_left(app: FastAPI, event_id: str) -> int:
    document = await app.state.database["events"].find_one({"_id": ObjectId(event_id)})
    seats: int = document["seats_available"]
    return seats


async def test_a_repeated_key_returns_the_original_booking(
    client: AsyncClient, app: FastAPI
) -> None:
    event_id = await create_event(client, app)  # 120 seats
    token = (await register_user(client))["access_token"]

    first = await book(client, event_id, 2, token, "key-1")
    second = await book(client, event_id, 2, token, "key-1")

    assert first.status_code == 201
    assert second.status_code == 200
    assert second.json() == first.json()
    assert await seats_left(app, event_id) == 118
    assert await app.state.database["bookings"].count_documents({}) == 1


async def test_a_key_reused_for_other_tickets_or_another_event_returns_409(
    client: AsyncClient, app: FastAPI
) -> None:
    event_id = await create_event(client, app)
    admin_token = await login(client, "admin@example.com")
    other = await client.post(
        "/api/events", json=event_payload(code="OTHER"), headers=auth_headers(admin_token)
    )
    token = (await register_user(client))["access_token"]
    await book(client, event_id, 2, token, "key-1")

    other_tickets = await book(client, event_id, 3, token, "key-1")
    other_event = await book(client, other.json()["id"], 2, token, "key-1")

    for response in (other_tickets, other_event):
        assert response.status_code == 409
        assert response.json()["error"]["code"] == "IDEMPOTENCY_KEY_REUSED"
    assert await seats_left(app, event_id) == 118
    assert await seats_left(app, other.json()["id"]) == 120


async def test_parallel_requests_with_one_key_book_once(client: AsyncClient, app: FastAPI) -> None:
    event_id = await create_event(client, app)
    token = (await register_user(client))["access_token"]

    # All in flight at once, so most of them look the key up before it is stored.
    responses = await asyncio.gather(
        *(book(client, event_id, 2, token, "key-1") for _ in range(10))
    )

    assert Counter(response.status_code for response in responses) == {201: 1, 200: 9}
    assert len({response.json()["id"] for response in responses}) == 1
    assert await seats_left(app, event_id) == 118


@pytest.mark.parametrize(
    "key", [b"", b"k" * 101, "ключ".encode()], ids=["empty", "long", "not-ascii"]
)
async def test_an_invalid_key_returns_422(client: AsyncClient, app: FastAPI, key: bytes) -> None:
    event_id = await create_event(client, app)
    token = (await register_user(client))["access_token"]

    response = await client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": 1},
        headers={b"Authorization": f"Bearer {token}".encode(), b"Idempotency-Key": key},
    )

    assert response.status_code == 422
    fields = [detail["field"].lower() for detail in response.json()["error"]["details"]]
    assert fields == ["idempotency-key"]
    assert await seats_left(app, event_id) == 120


async def test_two_users_can_use_the_same_key(client: AsyncClient, app: FastAPI) -> None:
    event_id = await create_event(client, app)
    asha = (await register_user(client, email="asha@example.com"))["access_token"]
    ravi = (await register_user(client, email="ravi@example.com"))["access_token"]

    first = await book(client, event_id, 2, asha, "key-1")
    second = await book(client, event_id, 2, ravi, "key-1")

    assert (first.status_code, second.status_code) == (201, 201)
    assert first.json()["id"] != second.json()["id"]
    assert await seats_left(app, event_id) == 116


class PausingBookingRepository:
    """The real booking repository, paused once after the first key lookup.

    That lookup signals `reached` and waits for `release` (5 s at most, so a bug fails
    instead of hanging); later ones go straight through (07 §3).
    """

    def __init__(self, real: MongoBookingRepository) -> None:
        self._real = real
        self.reached = asyncio.Event()
        self.release = asyncio.Event()
        self._paused = False

    def __getattr__(self, name: str) -> Any:
        # Every other method is the real one.
        return getattr(self._real, name)

    async def find_by_key(self, *args: Any) -> Booking | None:
        found = await self._real.find_by_key(*args)
        if not self._paused:
            self._paused = True
            self.reached.set()
            await asyncio.wait_for(self.release.wait(), timeout=5)
        return found


async def test_a_duplicate_that_loses_the_last_seats_to_its_twin_gets_the_same_booking(
    client: AsyncClient, app: FastAPI
) -> None:
    event_id = await create_event(client, app, seats_available=2)
    token = (await register_user(client))["access_token"]
    barrier = PausingBookingRepository(MongoBookingRepository(app.state.database))
    app.dependency_overrides[get_booking_repository] = lambda: barrier
    try:
        # 1. One request finds its key unused, then waits at the barrier.
        paused = asyncio.create_task(book(client, event_id, 2, token, "key-1"))
        await asyncio.wait_for(barrier.reached.wait(), timeout=5)
        # 2. Its twin takes the last seats and commits.
        winner = await book(client, event_id, 2, token, "key-1")
        # 3. The first one goes on, and finds no seats.
        barrier.release.set()
        loser = await paused
    finally:
        del app.dependency_overrides[get_booking_repository]

    assert winner.status_code == 201
    assert loser.status_code == 200, loser.text
    assert loser.json() == winner.json()
    assert await seats_left(app, event_id) == 0
    assert await app.state.database["bookings"].count_documents({}) == 1
