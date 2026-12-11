from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, status

from app.api.dependencies import get_booking_service, get_clock, get_current_user
from app.api.paging import DEFAULT_LIMIT, DEFAULT_OFFSET
from app.api.schemas.bookings import BookingPage, BookingResponse, BookRequest
from app.domain.models import Booking, User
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
    return _response(booking, clock.now())


@router.get("/bookings/me")
async def my_bookings(
    user: Annotated[User, Depends(get_current_user)],
    bookings: Annotated[BookingService, Depends(get_booking_service)],
    clock: Annotated[Clock, Depends(get_clock)],
) -> BookingPage:
    # Paging parameters arrive with T111.
    items, total = await bookings.my_bookings(user, DEFAULT_LIMIT, DEFAULT_OFFSET)
    now = clock.now()
    return BookingPage(
        items=[_response(booking, now) for booking in items],
        total=total,
        limit=DEFAULT_LIMIT,
        offset=DEFAULT_OFFSET,
    )


def _response(booking: Booking, now: datetime) -> BookingResponse:
    # The snapshot's starts_at is current for display (D5); cancel itself checks
    # the live event.
    return BookingResponse.from_booking(
        booking, can_cancel(booking.status, booking.event.starts_at, now)
    )
