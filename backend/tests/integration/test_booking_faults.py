from collections.abc import Iterator
from typing import Annotated, Any

import pytest
from bson import ObjectId
from fastapi import Depends, FastAPI
from httpx import AsyncClient
from pymongo.asynchronous.database import AsyncDatabase

from app.api.dependencies import get_booking_repository, get_database
from app.domain.models import Booking, NewBooking
from app.infrastructure.mongo.booking_repository import MongoBookingRepository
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
