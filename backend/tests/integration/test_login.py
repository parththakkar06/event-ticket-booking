from collections.abc import Iterator

import pytest
from fastapi import FastAPI
from httpx import AsyncClient

from app.api.dependencies import get_password_hasher
from app.domain.ports import PasswordHasher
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


class CountingHasher:
    """Wraps the real hasher and counts verifications; hashing is unchanged."""

    def __init__(self, real: PasswordHasher) -> None:
        self._real = real
        self.verify_calls = 0

    def hash(self, password: str) -> str:
        return self._real.hash(password)

    def verify(self, password: str, password_hash: str) -> bool:
        self.verify_calls += 1
        return self._real.verify(password, password_hash)


@pytest.fixture
def counting_hasher(app: FastAPI) -> Iterator[CountingHasher]:
    hasher = CountingHasher(app.state.password_hasher)
    app.dependency_overrides[get_password_hasher] = lambda: hasher
    yield hasher
    del app.dependency_overrides[get_password_hasher]


async def test_login_with_an_unknown_email_looks_exactly_like_a_wrong_password(
    client: AsyncClient, counting_hasher: CountingHasher
) -> None:
    await register_user(client, email="asha@example.com")
    wrong_password = await client.post(
        "/api/auth/login", json={"email": "asha@example.com", "password": "wrong password"}
    )
    counting_hasher.verify_calls = 0

    unknown_email = await client.post(
        "/api/auth/login", json={"email": "nobody@example.com", "password": "wrong password"}
    )

    assert unknown_email.status_code == wrong_password.status_code == 401
    assert unknown_email.json() == wrong_password.json()
    # A password is still verified (against a dummy hash), so the response time
    # doesn't reveal that the email is unknown (06 §1).
    assert counting_hasher.verify_calls == 1
