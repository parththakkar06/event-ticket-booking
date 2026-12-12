"""Creates or promotes an admin (ADR-0020)."""

from collections.abc import Callable
from typing import Any

from pymongo.asynchronous.database import AsyncDatabase


async def create_admin(
    database: AsyncDatabase[dict[str, Any]],
    email: str,
    ask_name_and_password: Callable[[], tuple[str, str]],
) -> None:
    """Make the account with this email an admin."""
