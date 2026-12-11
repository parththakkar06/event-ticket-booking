from bson import ObjectId
from fastapi import FastAPI
from httpx import AsyncClient

from tests.integration.factories import auth_headers, event_payload, register_admin, register_user


async def test_admin_deletes_an_event_without_bookings(client: AsyncClient, app: FastAPI) -> None:
    headers = auth_headers((await register_admin(client, app))["access_token"])
    created = await client.post("/api/events", json=event_payload(), headers=headers)
    event_id = created.json()["id"]

    response = await client.delete(f"/api/events/{event_id}", headers=headers)

    assert response.status_code == 204
    assert response.content == b""
    after = await client.get(f"/api/events/{event_id}", headers=headers)
    assert after.status_code == 404
    assert after.json()["error"]["code"] == "EVENT_NOT_FOUND"


async def test_non_admin_delete_returns_403(client: AsyncClient, app: FastAPI) -> None:
    admin_headers = auth_headers((await register_admin(client, app))["access_token"])
    created = await client.post("/api/events", json=event_payload(), headers=admin_headers)
    user_headers = auth_headers((await register_user(client))["access_token"])

    response = await client.delete(f"/api/events/{created.json()['id']}", headers=user_headers)

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "ADMIN_ONLY"
    assert await app.state.database["events"].count_documents({}) == 1


async def test_delete_an_event_with_a_confirmed_booking_returns_409(
    client: AsyncClient, app: FastAPI
) -> None:
    headers = auth_headers((await register_admin(client, app))["access_token"])
    created = await client.post("/api/events", json=event_payload(), headers=headers)
    event_id = created.json()["id"]
    user_headers = auth_headers((await register_user(client))["access_token"])
    booked = await client.post(
        f"/api/events/{event_id}/book", json={"tickets": 1}, headers=user_headers
    )
    assert booked.status_code == 201

    response = await client.delete(f"/api/events/{event_id}", headers=headers)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_HAS_BOOKINGS"
    assert await app.state.database["events"].count_documents({}) == 1


async def test_delete_an_event_whose_bookings_are_all_cancelled(
    client: AsyncClient, app: FastAPI
) -> None:
    headers = auth_headers((await register_admin(client, app))["access_token"])
    created = await client.post("/api/events", json=event_payload(), headers=headers)
    event_id = created.json()["id"]
    user_headers = auth_headers((await register_user(client))["access_token"])
    booked = await client.post(
        f"/api/events/{event_id}/book", json={"tickets": 1}, headers=user_headers
    )
    bookings = app.state.database["bookings"]
    # Cancelling arrives in Phase 6; until then, cancel in the store.
    await bookings.update_one(
        {"_id": ObjectId(booked.json()["id"])}, {"$set": {"status": "cancelled"}}
    )

    response = await client.delete(f"/api/events/{event_id}", headers=headers)

    assert response.status_code == 204
    # The cancelled booking keeps its snapshot, so it can still be shown (A6).
    stored = await bookings.find_one({"_id": ObjectId(booked.json()["id"])})
    assert stored is not None
    assert stored["event"]["name"] == "Coldplay: Music of the Spheres"
