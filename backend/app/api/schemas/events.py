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
    ValidationInfo,
    field_validator,
)

from app.domain.models import Category, Event, EventChanges, EventSearch, NewEvent
from app.domain.rules import normalise_event_code


def _to_utc(value: datetime) -> datetime:
    # Checked before converting, which fails for the first and last years Python knows.
    if not 2000 <= value.year <= 2100:
        raise ValueError("The year must be from 2000 to 2100.")
    # Stored and returned in UTC whatever offset the client sent (ADR-0019).
    return value.astimezone(UTC)


def _without_nul(value: str) -> str:
    # MongoDB refuses a regular expression containing one.
    if "\0" in value:
        raise ValueError("Must not contain a NUL character.")
    return value


EventCode = Annotated[str, AfterValidator(normalise_event_code)]
# AwareDatetime rejects times without an offset (A13).
StartsAt = Annotated[AwareDatetime, AfterValidator(_to_utc)]
EventText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
# StrictInt: JSON integers only, so 2.5, "2" and true are rejected (04 §1).
MAX_PRICE_PAISE = 10_000_000
PricePaise = Annotated[StrictInt, Field(ge=0, le=MAX_PRICE_PAISE)]
# Not strict: a query parameter always arrives as text.
PriceFilter = Annotated[int, Field(ge=0, le=MAX_PRICE_PAISE)]
Seats = Annotated[StrictInt, Field(ge=1, le=100_000)]
# Bounded so a search can't send an arbitrarily long pattern to the database (A21).
SearchText = Annotated[
    str, StringConstraints(min_length=1, max_length=100), AfterValidator(_without_nul)
]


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

    name: SearchText | None = None
    venue: SearchText | None = None
    category: Category | None = None
    date_from: StartsAt | None = None
    date_to: StartsAt | None = None
    min_price_paise: PriceFilter | None = None
    max_price_paise: PriceFilter | None = None

    # Each range is checked on its upper end, which is validated after the lower one
    # (fields validate in declaration order), so the error names the field to fix.
    @field_validator("date_to")
    @classmethod
    def _date_to_not_before_date_from(
        cls, date_to: datetime | None, info: ValidationInfo
    ) -> datetime | None:
        date_from = info.data.get("date_from")
        if date_to is not None and date_from is not None and date_to < date_from:
            raise ValueError("Must not be before date_from.")
        return date_to

    @field_validator("max_price_paise")
    @classmethod
    def _max_not_below_min(cls, maximum: int | None, info: ValidationInfo) -> int | None:
        minimum = info.data.get("min_price_paise")
        if maximum is not None and minimum is not None and maximum < minimum:
            raise ValueError("Must not be below min_price_paise.")
        return maximum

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
