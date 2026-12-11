from datetime import timedelta

import pytest
from fastapi import FastAPI
from httpx import AsyncClient

from tests.clock import FrozenClock
from tests.integration.factories import auth_headers, register_user


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"Authorization": "Basic YXNoYTpwYXNz"},  # wrong scheme
        {"Authorization": "Bearer"},  # no token after the scheme
    ],
)
async def test_protected_endpoint_without_a_bearer_token_returns_401(
    client: AsyncClient, headers: dict[str, str]
) -> None:
    response = await client.get("/api/auth/me", headers=headers)

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHENTICATED"
    # RFC 9110: a 401 names the scheme the client should use.
    assert response.headers.get("www-authenticate") == "Bearer"


async def test_expired_token_returns_401(client: AsyncClient, clock: FrozenClock) -> None:
    token = (await register_user(client))["access_token"]
    clock.advance(timedelta(minutes=61))

    response = await client.get("/api/auth/me", headers=auth_headers(token))

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHENTICATED"


async def test_tampered_token_returns_401(client: AsyncClient) -> None:
    token = (await register_user(client))["access_token"]
    header, payload, signature = token.split(".")
    flipped = "A" if signature[0] != "A" else "B"

    response = await client.get(
        "/api/auth/me", headers=auth_headers(f"{header}.{payload}.{flipped}{signature[1:]}")
    )

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHENTICATED"


async def test_token_of_a_deleted_user_returns_401(client: AsyncClient, app: FastAPI) -> None:
    registered = await register_user(client)
    await app.state.database["users"].delete_one({"email": registered["user"]["email"]})

    response = await client.get("/api/auth/me", headers=auth_headers(registered["access_token"]))

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHENTICATED"
