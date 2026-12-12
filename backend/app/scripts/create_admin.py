"""Creates or promotes an admin (ADR-0020).

    uv run python -m app.scripts.create_admin --email you@example.com

Needs only MONGODB_URI (and MONGODB_DB if it isn't the default).
"""

import argparse
import asyncio
import sys
from collections.abc import Callable
from getpass import getpass
from typing import Any

from pydantic import TypeAdapter, ValidationError
from pymongo.asynchronous.database import AsyncDatabase

from app.api.schemas.auth import Email, RegisterRequest
from app.config import DatabaseSettings
from app.domain.models import Role
from app.infrastructure.clock import SystemClock
from app.infrastructure.mongo.client import create_client
from app.infrastructure.mongo.setup import ensure_indexes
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


def _prompt() -> tuple[str, str]:
    print("No account has this email yet, so a new one will be created.")
    name = input("Name: ")
    password = getpass("Password (8-128 characters): ")
    if getpass("Password again: ") != password:
        sys.exit("The passwords don't match. Nothing was changed.")
    return name, password


async def _run(email: str) -> None:
    settings = DatabaseSettings()
    async with create_client(settings) as client:
        database = client[settings.mongodb_db]
        # May run before the API's first start; the unique email index must exist.
        await ensure_indexes(database)
        await create_admin(database, email, _prompt)


def _field(location: tuple[int | str, ...]) -> str:
    return f"{'.'.join(map(str, location))}: " if location else ""


def main() -> None:
    parser = argparse.ArgumentParser(description="Create an admin, or promote an existing user.")
    parser.add_argument("--email", required=True)
    email: str = parser.parse_args().email
    try:
        asyncio.run(_run(email))
    except ValidationError as error:
        # Only the messages: str(error) would print the rejected password.
        problems = [f"{_field(problem['loc'])}{problem['msg']}" for problem in error.errors()]
        sys.exit("\n".join(problems))
    print(f"{email} is now an admin.")


if __name__ == "__main__":
    main()
