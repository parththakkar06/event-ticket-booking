from app.domain.ports import Clock


class JwtTokenService:
    def __init__(self, secret: str, expires_minutes: int, clock: Clock) -> None:
        self._secret = secret
        self._expires_minutes = expires_minutes
        self._clock = clock

    def issue(self, user_id: str) -> str:
        raise NotImplementedError

    def subject(self, token: str) -> str:
        raise NotImplementedError
