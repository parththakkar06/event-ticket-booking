"""Creates or promotes an admin (ADR-0020)."""

from collections.abc import Callable
from typing import Any

from pymongo.asynchronous.database import AsyncDatabase

from app.domain.models import Role
from app.infrastructure.clock import SystemClock
from app.infrastructure.mongo.user_repository import MongoUserRepository
from app.infrastructure.security.password_hasher import Argon2PasswordHasher


async def create_admin(
    database: AsyncDatabase[dict[str, Any]],
    email: str,
    ask_name_and_password: Callable[[], tuple[str, str]],
) -> None:
    """Make the account with this email an admin."""
    name, password = ask_name_and_password()
    await MongoUserRepository(database).add(
        name=name,
        email=email,
        password_hash=Argon2PasswordHasher().hash(password),
        role=Role.ADMIN,
        now=SystemClock().now(),
    )
