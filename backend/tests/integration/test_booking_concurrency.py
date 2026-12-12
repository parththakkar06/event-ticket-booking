import asyncio
from collections import Counter
from typing import Any

from bson import ObjectId
from fastapi import FastAPI
from httpx import AsyncClient

from app.api.dependencies import get_booking_repository
from app.infrastructure.mongo.booking_repository import MongoBookingRepository
from tests.integration.factories import auth_headers, event_payload, register_admin, register_user


async def test_parallel_bookings_never_oversell(client: AsyncClient, app: FastAPI) -> None:
    admin_headers = auth_headers((await register_admin(client, app))["access_token"])
    created = await client.post(
        "/api/events", json=event_payload(seats_available=10), headers=admin_headers
    )
    event_id = created.json()["id"]
    user_headers = auth_headers((await register_user(client))["access_token"])

    # 50 one-ticket requests for 10 seats, all in flight at once.
    responses = await asyncio.gather(
        *(
            client.post(f"/api/events/{event_id}/book", json={"tickets": 1}, headers=user_headers)
            for _ in range(50)
        )
    )

    statuses = Counter(response.status_code for response in responses)
    assert statuses == {201: 10, 409: 40}
    event = await app.state.database["events"].find_one({"_id": ObjectId(event_id)})
    assert event is not None
    assert event["seats_available"] == 0
    assert await app.state.database["bookings"].count_documents({}) == 10


async def test_parallel_cancels_return_seats_once(client: AsyncClient, app: FastAPI) -> None:
    admin_headers = auth_headers((await register_admin(client, app))["access_token"])
    created = await client.post(
        "/api/events", json=event_payload(seats_available=10), headers=admin_headers
    )
    event_id = created.json()["id"]
    user_headers = auth_headers((await register_user(client))["access_token"])
    booked = await client.post(
        f"/api/events/{event_id}/book", json={"tickets": 3}, headers=user_headers
    )
    booking_id = booked.json()["id"]

    # Ten cancels of the same booking, all in flight at once.
    responses = await asyncio.gather(
        *(
            client.post(f"/api/bookings/{booking_id}/cancel", headers=user_headers)
            for _ in range(10)
        )
    )

    statuses = Counter(response.status_code for response in responses)
    assert statuses == {200: 1, 409: 9}
    event = await app.state.database["events"].find_one({"_id": ObjectId(event_id)})
    assert event is not None
    assert event["seats_available"] == 10  # 7 + 3, returned exactly once


async def test_parallel_bookings_and_add_seats_sum_correctly(
    client: AsyncClient, app: FastAPI
) -> None:
    admin_headers = auth_headers((await register_admin(client, app))["access_token"])
    created = await client.post(
        "/api/events", json=event_payload(seats_available=15), headers=admin_headers
    )
    event_id = created.json()["id"]
    user_headers = auth_headers((await register_user(client))["access_token"])

    # 20 one-ticket bookings and 5 top-ups of 2 seats, all in flight at once. Whether
    # a booking finds a seat depends on the order, so the count is read back.
    bookings = [
        client.post(f"/api/events/{event_id}/book", json={"tickets": 1}, headers=user_headers)
        for _ in range(20)
    ]
    top_ups = [
        client.post(f"/api/events/{event_id}/add-seats", json={"seats": 2}, headers=admin_headers)
        for _ in range(5)
    ]
    responses = await asyncio.gather(*bookings, *top_ups)

    booked = sum(response.status_code == 201 for response in responses[:20])
    assert all(response.status_code in (201, 409) for response in responses[:20])
    assert all(response.status_code == 200 for response in responses[20:])
    event = await app.state.database["events"].find_one({"_id": ObjectId(event_id)})
    assert event is not None
    assert event["seats_available"] == 15 + 5 * 2 - booked
    assert await app.state.database["bookings"].count_documents({}) == booked


class PausingBookingRepository:
    """The real booking repository, paused once inside the delete's bookings check.

    The first has_confirmed_for_event call signals `reached` and waits for `release`
    (5 s at most, so a bug fails instead of hanging); later calls go straight
    through (07 §3).
    """

    def __init__(self, real: MongoBookingRepository) -> None:
        self._real = real
        self.reached = asyncio.Event()
        self.release = asyncio.Event()
        self._paused = False

    def __getattr__(self, name: str) -> Any:
        # Every other method is the real one.
        return getattr(self._real, name)

    async def has_confirmed_for_event(self, *args: Any, **kwargs: Any) -> bool:
        found: bool = await self._real.has_confirmed_for_event(*args, **kwargs)
        if not self._paused:
            self._paused = True
            self.reached.set()
            await asyncio.wait_for(self.release.wait(), timeout=5)
        return found


async def test_delete_paused_after_its_check_loses_to_a_booking(
    client: AsyncClient, app: FastAPI
) -> None:
    admin_headers = auth_headers((await register_admin(client, app))["access_token"])
    created = await client.post("/api/events", json=event_payload(), headers=admin_headers)
    event_id = created.json()["id"]
    user_headers = auth_headers((await register_user(client))["access_token"])
    # One barrier for every request in the test, so only the delete's first check
    # pauses.
    barrier = PausingBookingRepository(MongoBookingRepository(app.state.database))
    app.dependency_overrides[get_booking_repository] = lambda: barrier
    try:
        # 1. The delete finds no confirmed bookings, then waits at the barrier.
        delete = asyncio.create_task(
            client.delete(f"/api/events/{event_id}", headers=admin_headers)
        )
        await asyncio.wait_for(barrier.reached.wait(), timeout=5)
        # 2. A booking commits while the delete is paused.
        booked = await client.post(
            f"/api/events/{event_id}/book", json={"tickets": 1}, headers=user_headers
        )
        # 3. The delete goes on.
        barrier.release.set()
        deleted = await delete
    finally:
        del app.dependency_overrides[get_booking_repository]

    assert booked.status_code == 201
    assert deleted.status_code == 409
    assert deleted.json()["error"]["code"] == "EVENT_HAS_BOOKINGS"
    assert await app.state.database["events"].find_one({"_id": ObjectId(event_id)}) is not None
