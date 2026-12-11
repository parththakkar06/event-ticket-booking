from datetime import timedelta
from typing import Any

import jwt
import pytest

from app.domain.errors import Unauthenticated
from app.infrastructure.security.jwt_tokens import JwtTokenService
from tests.clock import FrozenClock

# Test-only key, 48 bytes so PyJWT doesn't warn about a short HMAC key.
SECRET = "unit-test-signing-key-not-a-real-secret-00000000"
USER_ID = "6759a0aac2a4b81e2f3d4a01"


@pytest.fixture
def clock() -> FrozenClock:
    return FrozenClock()


@pytest.fixture
def tokens(clock: FrozenClock) -> JwtTokenService:
    return JwtTokenService(secret=SECRET, expires_minutes=60, clock=clock)


def claims(clock: FrozenClock, **overrides: Any) -> dict[str, Any]:
    issued_at = int(clock.now().timestamp())
    values: dict[str, Any] = {"sub": USER_ID, "iat": issued_at, "exp": issued_at + 3600}
    values.update(overrides)
    return {key: value for key, value in values.items() if value is not None}


def test_issued_token_round_trips_the_user_id(tokens: JwtTokenService) -> None:
    assert tokens.subject(tokens.issue(USER_ID)) == USER_ID


def test_token_is_still_valid_within_the_leeway_after_expiry(
    tokens: JwtTokenService, clock: FrozenClock
) -> None:
    token = tokens.issue(USER_ID)
    clock.advance(timedelta(minutes=60, seconds=29))

    assert tokens.subject(token) == USER_ID


def test_token_expires_by_the_injected_clock(tokens: JwtTokenService, clock: FrozenClock) -> None:
    token = tokens.issue(USER_ID)
    clock.advance(timedelta(minutes=60, seconds=30))

    with pytest.raises(Unauthenticated):
        tokens.subject(token)


def test_tampered_token_is_rejected(tokens: JwtTokenService, clock: FrozenClock) -> None:
    header, _payload, signature = tokens.issue(USER_ID).split(".")
    forged_payload = jwt.encode(claims(clock, sub="someone-else"), SECRET).split(".")[1]

    with pytest.raises(Unauthenticated):
        tokens.subject(f"{header}.{forged_payload}.{signature}")


def test_token_signed_with_another_secret_is_rejected(
    tokens: JwtTokenService, clock: FrozenClock
) -> None:
    other = jwt.encode(claims(clock), "a-different-key-that-is-also-48-bytes-long-00000")

    with pytest.raises(Unauthenticated):
        tokens.subject(other)


def test_unsigned_alg_none_token_is_rejected(tokens: JwtTokenService, clock: FrozenClock) -> None:
    unsigned = jwt.encode(claims(clock), key=None, algorithm="none")

    with pytest.raises(Unauthenticated):
        tokens.subject(unsigned)


@pytest.mark.parametrize("missing", ["sub", "iat", "exp"])
def test_token_missing_a_required_claim_is_rejected(
    tokens: JwtTokenService, clock: FrozenClock, missing: str
) -> None:
    incomplete = jwt.encode(claims(clock, **{missing: None}), SECRET)

    with pytest.raises(Unauthenticated):
        tokens.subject(incomplete)


def test_garbage_is_rejected(tokens: JwtTokenService) -> None:
    with pytest.raises(Unauthenticated):
        tokens.subject("not-a-jwt")
