from fastapi import FastAPI
from httpx import AsyncClient

from tests.integration.factories import auth_headers, event_payload, register_admin


async def test_admin_creates_an_event(client: AsyncClient, app: FastAPI) -> None:
    admin = await register_admin(client, app)

    response = await client.post(
        "/api/events", json=event_payload(), headers=auth_headers(admin["access_token"])
    )

    assert response.status_code == 201
    event = response.json()
    assert event == {
        "id": event["id"],
        "code": "COLDPLAY-MUM-26",
        "name": "Coldplay: Music of the Spheres",
        "venue": "DY Patil Stadium, Navi Mumbai",
        "category": "concert",
        "starts_at": "2026-12-20T13:30:00Z",
        "price_paise": 450000,
        "seats_available": 120,
    }
    assert response.headers["location"] == f"/api/events/{event['id']}"
