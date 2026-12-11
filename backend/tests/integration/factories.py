"""Build test data through the real API, so tests exercise the real paths (07 §3)."""

from typing import Any

from fastapi import FastAPI
from httpx import AsyncClient

DEFAULT_PASSWORD = "correct horse 42"


async def register_user(
    client: AsyncClient,
    email: str = "asha@example.com",
    name: str = "Asha Rao",
    password: str = DEFAULT_PASSWORD,
) -> dict[str, Any]:
    """Register a user and return the token response body."""
    response = await client.post(
        "/api/auth/register", json={"name": name, "email": email, "password": password}
    )
    assert response.status_code == 201, response.text
    body: dict[str, Any] = response.json()
    return body


async def login(client: AsyncClient, email: str, password: str = DEFAULT_PASSWORD) -> str:
    """Log in again and return a fresh token, e.g. after moving the clock past expiry."""
    response = await client.post("/api/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    token: str = response.json()["access_token"]
    return token


def auth_headers(access_token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {access_token}"}


async def register_admin(
    client: AsyncClient, app: FastAPI, email: str = "admin@example.com"
) -> dict[str, Any]:
    """Register a user, then promote them in the database, as the CLI script would (A1).

    The token stays valid after promotion: the role is read from the database on
    every request (R45).
    """
    registered = await register_user(client, email=email, name="Admin")
    await app.state.database["users"].update_one(
        {"email": registered["user"]["email"]}, {"$set": {"role": "admin"}}
    )
    return registered


def event_payload(**overrides: Any) -> dict[str, Any]:
    """A valid create-event body, starting after the frozen test clock's now."""
    payload: dict[str, Any] = {
        "code": "coldplay-mum-26",
        "name": "Coldplay: Music of the Spheres",
        "venue": "DY Patil Stadium, Navi Mumbai",
        "category": "concert",
        "starts_at": "2026-12-20T19:00:00+05:30",
        "price_paise": 450000,
        "seats_available": 120,
    }
    payload.update(overrides)
    return payload
