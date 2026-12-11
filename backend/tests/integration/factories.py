"""Build test data through the real API, so tests exercise the real paths (07 §3)."""

from typing import Any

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


def auth_headers(access_token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {access_token}"}
