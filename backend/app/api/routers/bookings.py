from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Header, Response, status

from app.api.dependencies import get_booking_service, get_clock, get_current_user
from app.api.paging import DEFAULT_LIMIT, DEFAULT_OFFSET, Limit, Offset
from app.api.schemas.bookings import BookingPage, BookingResponse, BookRequest, IdempotencyKey
from app.domain.models import Booking, User
from app.domain.ports import Clock
from app.domain.rules import can_cancel
from app.services.booking_service import BookingService

router = APIRouter(prefix="/api")


@router.post(
    "/events/{event_id}/book",
    status_code=status.HTTP_201_CREATED,
    responses={
        200: {
            "model": BookingResponse,
            "description": "The original booking, for a repeated Idempotency-Key",
        }
    },
)
async def book(
    event_id: str,
    body: BookRequest,
    response: Response,
    user: Annotated[User, Depends(get_current_user)],
    bookings: Annotated[BookingService, Depends(get_booking_service)],
    clock: Annotated[Clock, Depends(get_clock)],
    idempotency_key: Annotated[IdempotencyKey | None, Header()] = None,
) -> BookingResponse:
    booking, is_new = await bookings.book(user, event_id, body.tickets, idempotency_key)
    if not is_new:
        response.status_code = status.HTTP_200_OK
    return _response(booking, clock.now())


@router.post("/bookings/{booking_id}/cancel")
async def cancel(
    booking_id: str,
    user: Annotated[User, Depends(get_current_user)],
    bookings: Annotated[BookingService, Depends(get_booking_service)],
    clock: Annotated[Clock, Depends(get_clock)],
) -> BookingResponse:
    return _response(await bookings.cancel(user, booking_id), clock.now())


@router.get("/bookings/me")
async def my_bookings(
    user: Annotated[User, Depends(get_current_user)],
    bookings: Annotated[BookingService, Depends(get_booking_service)],
    clock: Annotated[Clock, Depends(get_clock)],
    limit: Limit = DEFAULT_LIMIT,
    offset: Offset = DEFAULT_OFFSET,
) -> BookingPage:
    items, total = await bookings.my_bookings(user, limit, offset)
    now = clock.now()
    return BookingPage(
        items=[_response(booking, now) for booking in items],
        total=total,
        limit=limit,
        offset=offset,
    )


def _response(booking: Booking, now: datetime) -> BookingResponse:
    # The snapshot's starts_at is current for display (D5); cancel itself checks
    # the live event.
    return BookingResponse.from_booking(
        booking, can_cancel(booking.status, booking.event.starts_at, now)
    )
