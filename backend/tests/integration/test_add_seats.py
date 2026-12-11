from datetime import timedelta
from typing import Any

import pytest
from fastapi import FastAPI
from httpx import AsyncClient

from tests.clock import FrozenClock
from tests.integration.factories import (
    auth_headers,
    event_payload,
    login,
    register_admin,
    register_user,
)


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


async def test_non_admin_add_seats_returns_403(client: AsyncClient, app: FastAPI) -> None:
    event = await create_event(
        client, auth_headers((await register_admin(client, app))["access_token"])
    )
    user_headers = auth_headers((await register_user(client))["access_token"])

    response = await client.post(
        f"/api/events/{event['id']}/add-seats", json={"seats": 50}, headers=user_headers
    )

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "ADMIN_ONLY"
    document = await app.state.database["events"].find_one({})
    assert document is not None
    assert document["seats_available"] == 120


@pytest.mark.parametrize("seats", [0, 2.5, 100_001])
async def test_add_seats_with_an_invalid_count_returns_422(
    client: AsyncClient, app: FastAPI, seats: float
) -> None:
    headers = auth_headers((await register_admin(client, app))["access_token"])
    event = await create_event(client, headers)

    response = await client.post(
        f"/api/events/{event['id']}/add-seats", json={"seats": seats}, headers=headers
    )

    assert response.status_code == 422
    assert [d["field"] for d in response.json()["error"]["details"]] == ["seats"]


async def test_add_seats_on_a_started_event_returns_409(
    client: AsyncClient, app: FastAPI, clock: FrozenClock
) -> None:
    admin = await register_admin(client, app)
    event = await create_event(client, auth_headers(admin["access_token"]))
    # Exactly at the start (2026-12-20 13:30 UTC) counts as started (A7). The jump
    # also expires the first token, so log in again.
    clock.advance(timedelta(days=9, hours=3, minutes=30))
    headers = auth_headers(await login(client, admin["user"]["email"]))

    response = await client.post(
        f"/api/events/{event['id']}/add-seats", json={"seats": 50}, headers=headers
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_ALREADY_STARTED"
    document = await app.state.database["events"].find_one({})
    assert document is not None
    assert document["seats_available"] == 120
