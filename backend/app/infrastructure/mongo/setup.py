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
    # Upcoming list and date-range search, sorted by start (03 §2).
    await database["events"].create_index("starts_at", name="starts_at")
    # My bookings, newest first (03 §3).
    await database["bookings"].create_index(
        [("user_id", 1), ("booked_at", -1)], name="user_booked_at"
    )
    # "Any confirmed booking for this event?" and the snapshot refresh (03 §3).
    await database["bookings"].create_index([("event_id", 1), ("status", 1)], name="event_status")
    # Category filter with the same upcoming sort (03 §2).
    await database["events"].create_index(
        [("category", 1), ("starts_at", 1)], name="category_starts_at"
    )

    # A key stands for one booking per user, also when requests race (05 §5). Bookings
    # without a key are left out of the index.
    await database["bookings"].create_index(
        [("user_id", 1), ("idempotency_key", 1)],
        name="uniq_user_idempotency_key",
        unique=True,
        partialFilterExpression={"idempotency_key": {"$type": "string"}},
    )
