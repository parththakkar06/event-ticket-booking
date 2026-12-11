"""Interfaces the services depend on; infrastructure provides the implementations."""

from datetime import datetime
from typing import Protocol


class Clock(Protocol):
    """Source of the current time, injected so every time rule is testable."""

    def now(self) -> datetime:
        """The current time, timezone-aware, in UTC."""
        ...


class TokenService(Protocol):
    def issue(self, user_id: str) -> str:
        """A signed access token whose subject is `user_id`."""
        ...

    def subject(self, token: str) -> str:
        """The user id in a valid token. Raises Unauthenticated otherwise."""
        ...
