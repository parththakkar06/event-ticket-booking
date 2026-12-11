from httpx import AsyncClient

from tests.integration.factories import auth_headers, register_user


async def test_me_returns_the_current_users_id_name_email_and_role(client: AsyncClient) -> None:
    registered = await register_user(client, email="Asha@Example.com", name="Asha Rao")

    response = await client.get("/api/auth/me", headers=auth_headers(registered["access_token"]))

    assert response.status_code == 200
    assert response.json() == {
        "id": registered["user"]["id"],
        "name": "Asha Rao",
        "email": "asha@example.com",
        "role": "user",
    }
