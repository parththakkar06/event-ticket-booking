from typing import Any

from bson import ObjectId
from fastapi import FastAPI
from httpx import AsyncClient

from tests.integration.factories import auth_headers, event_payload, register_admin, register_user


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
