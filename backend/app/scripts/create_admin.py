"""Creates or promotes an admin (ADR-0020)."""

from collections.abc import Callable
from typing import Any

from pydantic import TypeAdapter
from pymongo.asynchronous.database import AsyncDatabase

from app.api.schemas.auth import Email, RegisterRequest
from app.domain.models import Role
from app.infrastructure.clock import SystemClock
from app.infrastructure.mongo.user_repository import MongoUserRepository
from app.infrastructure.security.password_hasher import Argon2PasswordHasher

_email: TypeAdapter[str] = TypeAdapter(Email)


async def create_admin(
    database: AsyncDatabase[dict[str, Any]],
    email: str,
    ask_name_and_password: Callable[[], tuple[str, str]],
) -> None:
    """Make the account with this email an admin, creating it if there is none.

    The name and password are asked for only when a new account is needed.
    """
    # The same normalisation as registration, so the lookup finds the stored email (A5).
    email = _email.validate_python(email)
    users = MongoUserRepository(database)
    if await users.set_role(email, Role.ADMIN):
        return
    name, password = ask_name_and_password()
    # Admins follow the same rules as everyone who registers.
    details = RegisterRequest(name=name, email=email, password=password)
    await users.add(
        name=details.name,
        email=details.email,
        password_hash=Argon2PasswordHasher().hash(details.password),
        role=Role.ADMIN,
        now=SystemClock().now(),
    )
