from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, StrictInt

from app.domain.models import Booking, BookingStatus, Category


class BookRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # StrictInt: JSON integers only, so "2" and true are rejected (04 §1).
    # The upper limit is the cap on an event's seats (04 §5).
    tickets: StrictInt = Field(ge=1, le=100_000)


class EventSnapshotResponse(BaseModel):
    code: str
    name: str
    venue: str
    category: Category
    starts_at: datetime


class BookingResponse(BaseModel):
    id: str
    event_id: str
    event: EventSnapshotResponse
    tickets: int
    unit_price_paise: int
    total_price_paise: int
    status: BookingStatus
    booked_at: datetime
    cancelled_at: datetime | None
    # Not stored: computed per request from the status and the clock (03 §3).
    can_cancel: bool

    @classmethod
    def from_booking(cls, booking: Booking, can_cancel: bool) -> "BookingResponse":
        snapshot = booking.event
        return cls(
            id=booking.id,
            event_id=booking.event_id,
            event=EventSnapshotResponse(
                code=snapshot.code,
                name=snapshot.name,
                venue=snapshot.venue,
                category=snapshot.category,
                starts_at=snapshot.starts_at,
            ),
            tickets=booking.tickets,
            unit_price_paise=booking.unit_price_paise,
            total_price_paise=booking.total_price_paise,
            status=booking.status,
            booked_at=booking.booked_at,
            cancelled_at=booking.cancelled_at,
            can_cancel=can_cancel,
        )


class BookingPage(BaseModel):
    items: list[BookingResponse]
    total: int
    limit: int
    offset: int
