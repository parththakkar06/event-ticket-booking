"""T033: too many login or register attempts from one address (R46)."""

from datetime import timedelta

from httpx import AsyncClient, Response

from tests.clock import FrozenClock
from tests.integration.factories import DEFAULT_PASSWORD, register_user


async def attempt_login(client: AsyncClient, **headers: str) -> Response:
    return await client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "wrong password"},
        headers=headers,
    )


async def test_the_sixth_login_within_a_minute_is_rejected(
    client: AsyncClient, clock: FrozenClock
) -> None:
    for _ in range(5):
        assert (await attempt_login(client)).status_code == 401
    clock.advance(timedelta(seconds=15))

    response = await attempt_login(client)

    assert response.status_code == 429
    assert response.json()["error"]["code"] == "RATE_LIMITED"
    assert response.headers["Retry-After"] == "45"


async def test_the_fourth_registration_within_a_minute_is_rejected(client: AsyncClient) -> None:
    for n in range(3):
        await register_user(client, email=f"user{n}@example.com")

    response = await client.post(
        "/api/auth/register",
        json={"name": "Asha Rao", "email": "user3@example.com", "password": DEFAULT_PASSWORD},
    )

    assert response.status_code == 429
    assert response.json()["error"]["code"] == "RATE_LIMITED"
    # Each action has its own limit, so the new users can still log in.
    assert (await attempt_login(client)).status_code == 401
