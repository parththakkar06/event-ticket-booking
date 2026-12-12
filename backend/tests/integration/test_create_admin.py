from fastapi import FastAPI
from httpx import AsyncClient

from app.scripts.create_admin import create_admin
from tests.integration.factories import DEFAULT_PASSWORD, auth_headers, event_payload, login


async def test_a_new_email_creates_an_admin_who_can_use_admin_endpoints(
    client: AsyncClient, app: FastAPI
) -> None:
    await create_admin(app.state.database, "admin@example.com", lambda: ("Admin", DEFAULT_PASSWORD))

    token = await login(client, "admin@example.com")
    created = await client.post("/api/events", json=event_payload(), headers=auth_headers(token))
    assert created.status_code == 201
