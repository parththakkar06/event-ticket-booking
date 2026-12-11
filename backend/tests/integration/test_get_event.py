from datetime import timedelta

import pytest
from fastapi import FastAPI
from httpx import AsyncClient

from tests.clock import FrozenClock
from tests.integration.factories import auth_headers, event_payload, register_admin, register_user


async def test_get_returns_an_event_even_after_it_has_started(
    client: AsyncClient, app: FastAPI, clock: FrozenClock
) -> None:
    admin_headers = auth_headers((await register_admin(client, app))["access_token"])
    created = await client.post(
        "/api/events",
        json=event_payload(starts_at="2026-12-11T10:30:00Z"),
        headers=admin_headers,
    )
    user_headers = auth_headers((await register_user(client))["access_token"])
    clock.advance(timedelta(minutes=45))  # started 15 minutes ago; token still valid

    response = await client.get(f"/api/events/{created.json()['id']}", headers=user_headers)

    assert response.status_code == 200
    assert response.json() == created.json()


@pytest.mark.parametrize("event_id", ["6b1c2d63cb54e8327f1f9d5c", "not-an-object-id"])
async def test_get_an_unknown_or_malformed_id_returns_404(
    client: AsyncClient, event_id: str
) -> None:
    user_headers = auth_headers((await register_user(client))["access_token"])

    response = await client.get(f"/api/events/{event_id}", headers=user_headers)

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "EVENT_NOT_FOUND"


async def test_get_without_a_token_returns_401(client: AsyncClient, app: FastAPI) -> None:
    admin_headers = auth_headers((await register_admin(client, app))["access_token"])
    created = await client.post("/api/events", json=event_payload(), headers=admin_headers)

    response = await client.get(f"/api/events/{created.json()['id']}")

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHENTICATED"
