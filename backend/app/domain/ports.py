"""Interfaces the services depend on; infrastructure provides the implementations."""

from datetime import datetime
from typing import Protocol

from app.domain.models import Role, User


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


class PasswordHasher(Protocol):
    def hash(self, password: str) -> str:
        """A salted, slow hash of `password`, safe to store."""
        ...


class UserRepository(Protocol):
    async def add(
        self, name: str, email: str, password_hash: str, role: Role, now: datetime
    ) -> User:
        """Insert a user and return it with its new id.

        Raises EmailAlreadyRegistered if the (lowercased) email is taken.
        """
        ...
