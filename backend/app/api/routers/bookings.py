from typing import Annotated

from fastapi import APIRouter, Depends, status

from app.api.dependencies import get_booking_service, get_clock, get_current_user
from app.api.schemas.bookings import BookingResponse, BookRequest
from app.domain.models import User
from app.domain.ports import Clock
from app.domain.rules import can_cancel
from app.services.booking_service import BookingService

router = APIRouter(prefix="/api")


@router.post("/events/{event_id}/book", status_code=status.HTTP_201_CREATED)
async def book(
    event_id: str,
    body: BookRequest,
    user: Annotated[User, Depends(get_current_user)],
    bookings: Annotated[BookingService, Depends(get_booking_service)],
    clock: Annotated[Clock, Depends(get_clock)],
) -> BookingResponse:
    booking = await bookings.book(user, event_id, body.tickets)
    # The snapshot's starts_at is current for display (D5); the service enforces
    # rules against the live event.
    return BookingResponse.from_booking(
        booking, can_cancel(booking.status, booking.event.starts_at, clock.now())
    )
