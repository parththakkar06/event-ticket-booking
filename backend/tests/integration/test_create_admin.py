import pytest
from fastapi import FastAPI
from httpx import AsyncClient
from pydantic import ValidationError

from app.scripts.create_admin import create_admin
from tests.integration.factories import (
    DEFAULT_PASSWORD,
    auth_headers,
    event_payload,
    login,
    register_user,
)


async def test_a_new_email_creates_an_admin_who_can_use_admin_endpoints(
    client: AsyncClient, app: FastAPI
) -> None:
    await create_admin(app.state.database, "admin@example.com", lambda: ("Admin", DEFAULT_PASSWORD))

    token = await login(client, "admin@example.com")
    created = await client.post("/api/events", json=event_payload(), headers=auth_headers(token))
    assert created.status_code == 201


def _must_not_ask() -> tuple[str, str]:
    raise AssertionError("Promoting an existing user must not ask for a name or password.")


async def test_an_existing_email_is_promoted_and_keeps_its_name_and_password(
    client: AsyncClient, app: FastAPI
) -> None:
    registered = await register_user(client, email="asha@example.com", name="Asha Rao")

    await create_admin(app.state.database, " Asha@Example.com ", _must_not_ask)

    token = await login(client, "asha@example.com")
    me = await client.get("/api/auth/me", headers=auth_headers(token))
    assert me.json() == {**registered["user"], "role": "admin"}


@pytest.mark.parametrize(
    ("email", "password"),
    [("not-an-email", DEFAULT_PASSWORD), ("admin@example.com", "7-chars")],
)
async def test_invalid_details_are_rejected_and_create_no_user(
    app: FastAPI, email: str, password: str
) -> None:
    with pytest.raises(ValidationError):
        await create_admin(app.state.database, email, lambda: ("Admin", password))

    assert await app.state.database["users"].count_documents({}) == 0
