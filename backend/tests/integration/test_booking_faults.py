from collections.abc import Iterator
from typing import Annotated, Any

import pytest
from bson import ObjectId
from fastapi import Depends, FastAPI
from httpx import AsyncClient
from pymongo.asynchronous.database import AsyncDatabase

from app.api.dependencies import get_booking_repository, get_database, get_event_repository
from app.domain.models import Booking, NewBooking
from app.infrastructure.mongo.booking_repository import MongoBookingRepository
from app.infrastructure.mongo.event_repository import MongoEventRepository
from tests.integration.factories import auth_headers, event_payload, register_admin, register_user


class InjectedFault(Exception):
    pass


class FailingBookingRepository:
    """The real repository, except that storing a booking fails (07 §2)."""

    def __init__(self, real: MongoBookingRepository) -> None:
        self._real = real

    async def add(self, new_booking: NewBooking, *args: Any, **kwargs: Any) -> Booking:
        raise InjectedFault("insert failed after the seats were taken")


@pytest.fixture
def failing_inserts(app: FastAPI) -> Iterator[None]:
    def provide(
        database: Annotated[AsyncDatabase[dict[str, Any]], Depends(get_database)],
    ) -> FailingBookingRepository:
        return FailingBookingRepository(MongoBookingRepository(database))

    app.dependency_overrides[get_booking_repository] = provide
    yield
    del app.dependency_overrides[get_booking_repository]


async def test_a_failed_insert_leaves_seats_unchanged(
    client: AsyncClient, app: FastAPI, failing_inserts: None
) -> None:
    admin_headers = auth_headers((await register_admin(client, app))["access_token"])
    created = await client.post("/api/events", json=event_payload(), headers=admin_headers)
    event_id = created.json()["id"]
    user_headers = auth_headers((await register_user(client))["access_token"])

    response = await client.post(
        f"/api/events/{event_id}/book", json={"tickets": 2}, headers=user_headers
    )

    assert response.status_code == 500
    event = await app.state.database["events"].find_one({"_id": ObjectId(event_id)})
    assert event is not None
    assert event["seats_available"] == 120  # the decrement was rolled back
    assert await app.state.database["bookings"].count_documents({}) == 0


class FailingSeatReturnRepository:
    """The real event repository, except that giving seats back fails (07 §2)."""

    def __init__(self, real: MongoEventRepository) -> None:
        self._real = real

    def __getattr__(self, name: str) -> Any:
        # Every other method is the real one.
        return getattr(self._real, name)

    async def return_seats(self, *args: Any, **kwargs: Any) -> Any:
        raise InjectedFault("seat return failed after the booking was cancelled")


async def test_a_failed_seat_return_leaves_the_booking_confirmed(
    client: AsyncClient, app: FastAPI
) -> None:
    admin_headers = auth_headers((await register_admin(client, app))["access_token"])
    created = await client.post("/api/events", json=event_payload(), headers=admin_headers)
    event_id = created.json()["id"]
    user_headers = auth_headers((await register_user(client))["access_token"])
    booked = await client.post(
        f"/api/events/{event_id}/book", json={"tickets": 2}, headers=user_headers
    )
    booking_id = booked.json()["id"]

    def provide(
        database: Annotated[AsyncDatabase[dict[str, Any]], Depends(get_database)],
    ) -> FailingSeatReturnRepository:
        return FailingSeatReturnRepository(MongoEventRepository(database))

    app.dependency_overrides[get_event_repository] = provide
    try:
        response = await client.post(f"/api/bookings/{booking_id}/cancel", headers=user_headers)
    finally:
        del app.dependency_overrides[get_event_repository]

    assert response.status_code == 500
    booking = await app.state.database["bookings"].find_one({"_id": ObjectId(booking_id)})
    assert booking is not None
    assert booking["status"] == "confirmed"  # the cancel was rolled back
    event = await app.state.database["events"].find_one({"_id": ObjectId(event_id)})
    assert event is not None
    assert event["seats_available"] == 118
