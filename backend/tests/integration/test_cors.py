from httpx import AsyncClient

from app.config import Settings


async def test_configured_origin_is_allowed(client: AsyncClient, settings: Settings) -> None:
    allowed_origin = settings.cors_origins[0]

    response = await client.get("/api/health", headers={"Origin": allowed_origin})

    assert response.headers.get("access-control-allow-origin") == allowed_origin


async def test_other_origin_gets_no_cors_header(client: AsyncClient) -> None:
    response = await client.get("/api/health", headers={"Origin": "https://evil.example"})

    assert "access-control-allow-origin" not in response.headers
