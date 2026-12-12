from fastapi import FastAPI
from httpx import AsyncClient

from app.api.dependencies import get_database
from app.config import Settings


async def test_configured_origin_is_allowed(client: AsyncClient, settings: Settings) -> None:
    allowed_origin = settings.cors_origins[0]

    response = await client.get("/api/health", headers={"Origin": allowed_origin})

    assert response.headers.get("access-control-allow-origin") == allowed_origin


async def test_other_origin_gets_no_cors_header(client: AsyncClient) -> None:
    response = await client.get("/api/health", headers={"Origin": "https://evil.example"})

    assert "access-control-allow-origin" not in response.headers


async def test_unexpected_error_is_readable_from_a_configured_origin(
    client: AsyncClient, app: FastAPI, settings: Settings
) -> None:
    allowed_origin = settings.cors_origins[0]

    def broken_database() -> None:
        raise RuntimeError("unexpected")

    app.dependency_overrides[get_database] = broken_database
    try:
        response = await client.get("/api/health", headers={"Origin": allowed_origin})
    finally:
        del app.dependency_overrides[get_database]

    assert response.status_code == 500
    assert response.json()["error"]["code"] == "INTERNAL_ERROR"
    # Without this header the browser hides the response from the SPA.
    assert response.headers.get("access-control-allow-origin") == allowed_origin
