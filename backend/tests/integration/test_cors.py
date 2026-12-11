from httpx import AsyncClient

from tests.conftest import ALLOWED_ORIGIN


async def test_configured_origin_is_allowed(client: AsyncClient) -> None:
    response = await client.get("/api/health", headers={"Origin": ALLOWED_ORIGIN})

    assert response.headers.get("access-control-allow-origin") == ALLOWED_ORIGIN


async def test_other_origin_gets_no_cors_header(client: AsyncClient) -> None:
    response = await client.get("/api/health", headers={"Origin": "https://evil.example"})

    assert "access-control-allow-origin" not in response.headers
