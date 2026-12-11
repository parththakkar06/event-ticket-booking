from datetime import datetime

from app.domain.errors import DomainError, EventAlreadyStarted, EventNotFound, InsufficientSeats
from app.domain.models import Booking, EventSnapshot, NewBooking, User
from app.domain.ports import BookingRepository, Clock, EventRepository
from app.domain.rules import total_price


class BookingService:
    def __init__(self, events: EventRepository, bookings: BookingRepository, clock: Clock) -> None:
        self._events = events
        self._bookings = bookings
        self._clock = clock

    async def book(self, user: User, event_id: str, tickets: int) -> Booking:
        now = self._clock.now()
        event = await self._events.reserve_seats(event_id, tickets, now)
        if event is None:
            raise await self._rejection(event_id, tickets, now)
        return await self._bookings.add(
            NewBooking(
                user_id=user.id,
                event_id=event.id,
                event=EventSnapshot.of(event),
                tickets=tickets,
                unit_price_paise=event.price_paise,
                total_price_paise=total_price(event.price_paise, tickets),
                booked_at=now,
            )
        )

    async def _rejection(self, event_id: str, tickets: int, now: datetime) -> DomainError:
        """Why reserve_seats matched nothing, in the order 04 documents (05 §3).

        Read after the fact, so seats may have changed since; the answer was
        still true when the request was decided.
        """
        event = await self._events.find_by_id(event_id)
        if event is None:
            return EventNotFound("No event has this id.")
        if event.starts_at <= now:
            return EventAlreadyStarted("This event has already started.")
        return InsufficientSeats(f"Only {event.seats_available} seats are left.")
