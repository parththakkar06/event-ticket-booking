from typing import Any

from bson import ObjectId
from fastapi import FastAPI
from httpx import AsyncClient

from tests.integration.factories import auth_headers, event_payload, register_admin, register_user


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
