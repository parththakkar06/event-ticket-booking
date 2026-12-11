import re

from fastapi import FastAPI
from httpx import AsyncClient

OBJECT_ID = re.compile(r"[0-9a-f]{24}")


async def test_register_returns_201_with_a_token_and_the_new_user(
    client: AsyncClient, app: FastAPI
) -> None:
    response = await client.post(
        "/api/auth/register",
        json={"name": "Asha Rao", "email": "Asha@Example.com", "password": "correct horse 42"},
    )

    assert response.status_code == 201
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["expires_in"] == 3600
    assert isinstance(body["access_token"], str) and body["access_token"]
    user = body["user"]
    assert OBJECT_ID.fullmatch(user["id"])
    assert user == {
        "id": user["id"],
        "name": "Asha Rao",
        "email": "asha@example.com",
        "role": "user",
    }

    stored = await app.state.database["users"].find_one({"email": "asha@example.com"})
    assert stored is not None
    assert str(stored["_id"]) == user["id"]
