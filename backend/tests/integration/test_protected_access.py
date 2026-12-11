import pytest
from httpx import AsyncClient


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
