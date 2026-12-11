import asyncio
from collections import Counter

from bson import ObjectId
from fastapi import FastAPI
from httpx import AsyncClient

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
