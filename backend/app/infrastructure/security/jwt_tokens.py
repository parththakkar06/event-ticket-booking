from datetime import UTC, datetime, timedelta

import jwt

from app.domain.errors import Unauthenticated
from app.domain.ports import Clock

# Fixed list: a token can't choose its own algorithm, so "alg: none" and
# key-confusion tricks fail (06 §2).
_ALGORITHMS = ["HS256"]
_CLOCK_SKEW_LEEWAY = timedelta(seconds=30)


class JwtTokenService:
    """HS256 access tokens carrying only the user id (ADR-0007)."""

    def __init__(self, secret: str, expires_minutes: int, clock: Clock) -> None:
        self._secret = secret
        self._expires_minutes = expires_minutes
        self._clock = clock

    def issue(self, user_id: str) -> str:
        issued_at = self._clock.now()
        claims = {
            "sub": user_id,
            "iat": issued_at,
            "exp": issued_at + timedelta(minutes=self._expires_minutes),
        }
        return jwt.encode(claims, self._secret, algorithm=_ALGORITHMS[0])

    def subject(self, token: str) -> str:
        try:
            claims = jwt.decode(
                token,
                self._secret,
                algorithms=_ALGORITHMS,
                # PyJWT's own time checks read the system clock; expiry is
                # checked below against the injected one instead.
                options={
                    "require": ["exp", "iat", "sub"],
                    "verify_exp": False,
                    "verify_iat": False,
                },
            )
        except jwt.InvalidTokenError as error:
            raise Unauthenticated("The access token is invalid.") from error

        expires_at = datetime.fromtimestamp(claims["exp"], UTC)
        if self._clock.now() >= expires_at + _CLOCK_SKEW_LEEWAY:
            raise Unauthenticated("The access token has expired.")
        subject: str = claims["sub"]
        return subject
