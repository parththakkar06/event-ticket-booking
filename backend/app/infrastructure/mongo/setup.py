from typing import Any

from pymongo.asynchronous.database import AsyncDatabase


async def ensure_indexes(database: AsyncDatabase[dict[str, Any]]) -> None:
    """Create the indexes from 03-data-model.md. Idempotent; runs at every startup."""
    # Uniqueness lives in the index, never in check-then-insert, so two
    # concurrent registrations can't both succeed (I6).
    await database["users"].create_index("email", unique=True, name="uniq_email")
    # Codes are stored normalised (trimmed, uppercased), so this is effectively
    # case-insensitive (R12, A10).
    await database["events"].create_index("code", unique=True, name="uniq_code")
