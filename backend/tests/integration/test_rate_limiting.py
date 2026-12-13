"""T033: too many login or register attempts from one address (R46)."""

from collections.abc import Iterator
from datetime import timedelta

import pytest
from fastapi import FastAPI
from httpx import AsyncClient, Response

from app.api.dependencies import get_settings
from app.config import Settings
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


@pytest.fixture
def behind_proxy(app: FastAPI, settings: Settings) -> Iterator[None]:
    trusting = settings.model_copy(update={"trust_proxy_headers": True})
    app.dependency_overrides[get_settings] = lambda: trusting
    yield
    del app.dependency_overrides[get_settings]


@pytest.mark.usefixtures("behind_proxy")
async def test_behind_the_proxy_each_client_has_its_own_limit(client: AsyncClient) -> None:
    for _ in range(5):
        await attempt_login(client, **{"X-Forwarded-For": "203.0.113.7"})

    same_client = await attempt_login(client, **{"X-Forwarded-For": "203.0.113.7"})
    other_client = await attempt_login(client, **{"X-Forwarded-For": "203.0.113.8"})

    assert same_client.status_code == 429
    assert other_client.status_code == 401


@pytest.mark.usefixtures("behind_proxy")
async def test_addresses_forged_by_the_client_do_not_give_it_a_new_limit(
    client: AsyncClient,
) -> None:
    # The proxy appends the address it saw, so only the last entry can be trusted.
    for n in range(5):
        await attempt_login(client, **{"X-Forwarded-For": f"1.2.3.{n}, 203.0.113.7"})

    response = await attempt_login(client, **{"X-Forwarded-For": "1.2.3.99, 203.0.113.7"})

    assert response.status_code == 429


@pytest.mark.usefixtures("behind_proxy")
async def test_cloudflares_client_address_is_the_key_whatever_was_forwarded(
    client: AsyncClient,
) -> None:
    for n in range(5):
        await attempt_login(
            client,
            **{"CF-Connecting-IP": "203.0.113.7", "X-Forwarded-For": f"1.2.3.{n}, 10.0.0.{n}"},
        )

    same_visitor = await attempt_login(
        client, **{"CF-Connecting-IP": "203.0.113.7", "X-Forwarded-For": "1.2.3.99, 10.0.0.99"}
    )
    other_visitor = await attempt_login(
        client, **{"CF-Connecting-IP": "203.0.113.8", "X-Forwarded-For": "1.2.3.99, 10.0.0.99"}
    )

    assert same_visitor.status_code == 429
    assert other_visitor.status_code == 401


@pytest.mark.parametrize("header", ["X-Forwarded-For", "CF-Connecting-IP"])
async def test_without_a_proxy_the_address_headers_are_ignored(
    client: AsyncClient, header: str
) -> None:
    for n in range(5):
        await attempt_login(client, **{header: f"203.0.113.{n}"})

    response = await attempt_login(client, **{header: "203.0.113.99"})

    assert response.status_code == 429


@pytest.mark.usefixtures("behind_proxy")
@pytest.mark.parametrize(
    ("headers", "source"),
    [
        (
            {"CF-Connecting-IP": "203.0.113.7", "X-Forwarded-For": "1.2.3.4, 10.0.0.1"},
            "cf-connecting-ip",
        ),
        ({"X-Forwarded-For": "1.2.3.4, 203.0.113.7"}, "fallback"),
    ],
)
async def test_a_rejection_logs_where_the_key_came_from_but_not_the_address(
    client: AsyncClient, caplog: pytest.LogCaptureFixture, headers: dict[str, str], source: str
) -> None:
    for _ in range(6):
        await attempt_login(client, **headers)

    # The hash is the start of `printf 203.0.113.7 | shasum -a 256`.
    assert [record.getMessage() for record in caplog.records if record.name.startswith("app")] == [
        f"Rate limit reached for login: key from {source}, address hash fec52565aa0cf18f"
    ]
