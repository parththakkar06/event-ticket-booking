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


async def test_register_with_a_role_field_returns_422_and_creates_no_user(
    client: AsyncClient, app: FastAPI
) -> None:
    response = await client.post(
        "/api/auth/register",
        json={
            "name": "Mallory",
            "email": "mallory@example.com",
            "password": "correct horse 42",
            "role": "admin",
        },
    )

    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "VALIDATION_ERROR"
    assert error["message"] == "The request has invalid fields."
    assert [detail["field"] for detail in error["details"]] == ["role"]
    assert await app.state.database["users"].count_documents({}) == 0


async def test_register_with_an_existing_email_in_another_case_returns_409(
    client: AsyncClient, app: FastAPI
) -> None:
    first = {"name": "Asha Rao", "email": "asha@example.com", "password": "correct horse 42"}
    assert (await client.post("/api/auth/register", json=first)).status_code == 201

    response = await client.post(
        "/api/auth/register",
        json={"name": "Asha Again", "email": " ASHA@Example.com ", "password": "another pass 42"},
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EMAIL_ALREADY_REGISTERED"
    assert await app.state.database["users"].count_documents({}) == 1
