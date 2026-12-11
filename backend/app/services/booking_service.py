from app.domain.errors import EventAlreadyStarted, EventNotFound, InsufficientSeats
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
        event = await self._events.find_by_id(event_id)
        if event is None:
            raise EventNotFound("No event has this id.")
        # Checked in the order 04 documents: not found, started, then seats.
        if event.starts_at <= now:
            raise EventAlreadyStarted("This event has already started.")
        if event.seats_available < tickets:
            raise InsufficientSeats(f"Only {event.seats_available} seats are left.")
        await self._events.take_seats(event.id, tickets, now)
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
