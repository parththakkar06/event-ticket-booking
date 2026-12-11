from datetime import UTC, datetime
from typing import Annotated

from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    StrictInt,
    StringConstraints,
)

from app.domain.models import Category, Event, EventChanges, EventSearch, NewEvent
from app.domain.rules import normalise_event_code


def _to_utc(value: datetime) -> datetime:
    # Stored and returned in UTC whatever offset the client sent (ADR-0019).
    return value.astimezone(UTC)


EventCode = Annotated[str, AfterValidator(normalise_event_code)]
# AwareDatetime rejects times without an offset (A13).
StartsAt = Annotated[AwareDatetime, AfterValidator(_to_utc)]
EventText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
# StrictInt: JSON integers only, so 2.5, "2" and true are rejected (04 §1).
PricePaise = Annotated[StrictInt, Field(ge=0, le=10_000_000)]
Seats = Annotated[StrictInt, Field(ge=1, le=100_000)]


class EventCreate(BaseModel):
    # Unknown fields fail loudly: they are usually a client bug or a
    # mass-assignment attempt (06 §6).
    model_config = ConfigDict(extra="forbid")

    code: EventCode
    name: EventText
    venue: EventText
    category: Category
    starts_at: StartsAt
    price_paise: PricePaise
    seats_available: Seats

    def to_new_event(self) -> NewEvent:
        return NewEvent(**self.model_dump())


class EventUpdate(BaseModel):
    # seats_available is deliberately absent: with extra="forbid", sending it is
    # a 422 (A8).
    model_config = ConfigDict(extra="forbid")

    code: EventCode
    name: EventText
    venue: EventText
    category: Category
    starts_at: StartsAt
    price_paise: PricePaise

    def to_changes(self) -> EventChanges:
        return EventChanges(**self.model_dump())


class AddSeats(BaseModel):
    model_config = ConfigDict(extra="forbid")

    seats: Seats


class EventResponse(BaseModel):
    id: str
    code: str
    name: str
    venue: str
    category: Category
    starts_at: datetime
    price_paise: int
    seats_available: int

    @classmethod
    def from_event(cls, event: Event) -> "EventResponse":
        return cls(
            id=event.id,
            code=event.code,
            name=event.name,
            venue=event.venue,
            category=event.category,
            starts_at=event.starts_at,
            price_paise=event.price_paise,
            seats_available=event.seats_available,
        )


class EventPage(BaseModel):
    items: list[EventResponse]
    total: int
    limit: int
    offset: int


class EventSearchQuery(BaseModel):
    """Search filters from the query string. Unknown parameters are ignored (04 §5)."""

    name: str | None = None
    venue: str | None = None
    category: Category | None = None
    date_from: StartsAt | None = None
    date_to: StartsAt | None = None
    min_price_paise: int | None = None
    max_price_paise: int | None = None

    def to_search(self) -> EventSearch:
        return EventSearch(
            name=self.name,
            venue=self.venue,
            category=self.category,
            date_from=self.date_from,
            date_to=self.date_to,
            min_price_paise=self.min_price_paise,
            max_price_paise=self.max_price_paise,
        )
