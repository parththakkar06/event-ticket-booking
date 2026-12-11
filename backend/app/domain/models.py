from dataclasses import dataclass
from datetime import datetime
from enum import StrEnum


class Category(StrEnum):
    CONCERT = "concert"
    CONFERENCE = "conference"
    SPORTS = "sports"
    THEATRE = "theatre"


class BookingStatus(StrEnum):
    CONFIRMED = "confirmed"
    CANCELLED = "cancelled"


@dataclass(frozen=True)
class EventSearch:
    """Optional search criteria, all ANDed; None means "don't filter on this"."""

    name: str | None = None
    venue: str | None = None
    category: Category | None = None
    date_from: datetime | None = None
    date_to: datetime | None = None
    min_price_paise: int | None = None
    max_price_paise: int | None = None
