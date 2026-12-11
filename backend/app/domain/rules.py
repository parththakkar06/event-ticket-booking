"""Pure business rules: no I/O, so they are unit-tested directly."""

import re
from datetime import datetime

from app.domain.models import BookingStatus

# [A-Z] covers ASCII letters only, so "É" (which upper() keeps) is refused.
# Used with fullmatch rather than match + "$", because "$" also matches just
# before a trailing newline.
_EVENT_CODE = re.compile(r"[A-Z0-9-]{3,20}")


def normalise_event_code(raw: str) -> str:
    """Return the canonical form of an event code, which the unique index is built on.

    Raises ValueError for codes outside ^[A-Z0-9-]{3,20}$ (A10).
    """
    code = raw.strip().upper()
    if not _EVENT_CODE.fullmatch(code):
        raise ValueError("Event code must be 3 to 20 characters: letters A-Z, digits or hyphens.")
    return code


def total_price(unit_price_paise: int, tickets: int) -> int:
    """Booking total, fixed at booking time from the price then (R16).

    Integer paise, so the result is exact (ADR-0018).
    """
    return unit_price_paise * tickets


def can_cancel(status: BookingStatus, starts_at: datetime, now: datetime) -> bool:
    raise NotImplementedError
