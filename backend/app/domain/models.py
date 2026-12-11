from dataclasses import dataclass
from datetime import datetime
from enum import StrEnum


class Category(StrEnum):
    CONCERT = "concert"
    CONFERENCE = "conference"
    SPORTS = "sports"
    THEATRE = "theatre"


class Role(StrEnum):
    USER = "user"
    ADMIN = "admin"


@dataclass(frozen=True)
class User:
    id: str
    name: str
    email: str
    password_hash: str
    role: Role


class BookingStatus(StrEnum):
    CONFIRMED = "confirmed"
    CANCELLED = "cancelled"


@dataclass(frozen=True)
class NewEvent:
    """An event as an admin describes it, before it has an id."""

    code: str
    name: str
    venue: str
    category: Category
    starts_at: datetime
    price_paise: int
    seats_available: int


@dataclass(frozen=True)
class EventChanges:
    """The fields an admin may edit. Seats change only through add-seats and
    bookings (A8)."""

    code: str
    name: str
    venue: str
    category: Category
    starts_at: datetime
    price_paise: int


@dataclass(frozen=True)
class Event:
    id: str
    code: str
    name: str
    venue: str
    category: Category
    starts_at: datetime
    price_paise: int
    seats_available: int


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
