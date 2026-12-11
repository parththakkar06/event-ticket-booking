from httpx import AsyncClient

from tests.integration.factories import DEFAULT_PASSWORD, auth_headers, register_user


async def test_login_with_correct_credentials_returns_a_token_that_works(
    client: AsyncClient,
) -> None:
    registered = await register_user(client, email="asha@example.com")

    response = await client.post(
        "/api/auth/login", json={"email": "Asha@Example.com", "password": DEFAULT_PASSWORD}
    )

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["user"]["id"] == registered["user"]["id"]

    me = await client.get("/api/auth/me", headers=auth_headers(body["access_token"]))
    assert me.status_code == 200
    assert me.json()["id"] == registered["user"]["id"]


async def test_login_with_a_wrong_password_returns_401_invalid_credentials(
    client: AsyncClient,
) -> None:
    await register_user(client, email="asha@example.com")

    response = await client.post(
        "/api/auth/login", json={"email": "asha@example.com", "password": "wrong password"}
    )

    assert response.status_code == 401
    assert response.json() == {
        "error": {"code": "INVALID_CREDENTIALS", "message": "Incorrect email or password."}
    }
