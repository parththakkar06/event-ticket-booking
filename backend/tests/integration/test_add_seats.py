from typing import Any

from fastapi import FastAPI
from httpx import AsyncClient

from tests.integration.factories import auth_headers, event_payload, register_admin


async def create_event(client: AsyncClient, headers: dict[str, str]) -> Any:
    response = await client.post("/api/events", json=event_payload(), headers=headers)
    assert response.status_code == 201
    return response.json()


async def test_admin_adds_seats(client: AsyncClient, app: FastAPI) -> None:
    headers = auth_headers((await register_admin(client, app))["access_token"])
    event = await create_event(client, headers)  # 120 seats

    response = await client.post(
        f"/api/events/{event['id']}/add-seats", json={"seats": 50}, headers=headers
    )

    assert response.status_code == 200
    assert response.json() == {**event, "seats_available": 170}
