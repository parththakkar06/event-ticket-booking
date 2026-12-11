from datetime import datetime

from app.domain.errors import (
    BookingAlreadyCancelled,
    BookingNotFound,
    DomainError,
    EventAlreadyStarted,
    EventNotFound,
    InsufficientSeats,
    NotBookingOwner,
)
from app.domain.models import Booking, BookingStatus, EventSnapshot, NewBooking, User
from app.domain.ports import BookingRepository, Clock, EventRepository, Transaction, UnitOfWork
from app.domain.rules import total_price


class _ReservationRejected(Exception):
    """reserve_seats matched nothing; raised inside the transaction to abort it."""


class BookingService:
    def __init__(
        self,
        events: EventRepository,
        bookings: BookingRepository,
        uow: UnitOfWork,
        clock: Clock,
    ) -> None:
        self._events = events
        self._bookings = bookings
        self._uow = uow
        self._clock = clock

    async def book(self, user: User, event_id: str, tickets: int) -> Booking:
        # Captured once, so a retried transaction applies the same rules (05 §2).
        now = self._clock.now()

        async def work(tx: Transaction) -> Booking:
            # Seats and booking commit together, or neither does (R42).
            event = await self._events.reserve_seats(event_id, tickets, now, tx)
            if event is None:
                raise _ReservationRejected
            return await self._bookings.add(
                NewBooking(
                    user_id=user.id,
                    event_id=event.id,
                    event=EventSnapshot.of(event),
                    tickets=tickets,
                    unit_price_paise=event.price_paise,
                    total_price_paise=total_price(event.price_paise, tickets),
                    booked_at=now,
                ),
                tx,
            )

        try:
            return await self._uow.run(work)
        except _ReservationRejected:
            raise await self._rejection(event_id, now) from None

    async def cancel(self, user: User, booking_id: str) -> Booking:
        now = self._clock.now()
        booking = await self._bookings.find_by_id(booking_id)
        if booking is None:
            raise BookingNotFound("No booking has this id.")
        # Admins included: only the person who booked may cancel (A4).
        if booking.user_id != user.id:
            raise NotBookingOwner("Only the person who booked can cancel this booking.")
        if booking.status is BookingStatus.CANCELLED:
            raise BookingAlreadyCancelled("This booking is already cancelled.")
        # The live event decides, never the booking's snapshot (R20, D5).
        event = await self._events.find_by_id(booking.event_id)
        if event is not None and event.starts_at <= now:
            raise EventAlreadyStarted("This event has already started.")

        async def work(tx: Transaction) -> Booking:
            # The status change and the seat return commit together (R42).
            cancelled = await self._bookings.mark_cancelled(booking_id, now, tx)
            if cancelled is None:
                # Someone else's cancel won between our read and this write.
                raise BookingAlreadyCancelled("This booking is already cancelled.")
            await self._events.return_seats(cancelled.event_id, cancelled.tickets, now, tx)
            return cancelled

        return await self._uow.run(work)

    async def my_bookings(self, user: User, limit: int, offset: int) -> tuple[list[Booking], int]:
        return await self._bookings.list_for_user(user.id, limit, offset)

    async def _rejection(self, event_id: str, now: datetime) -> DomainError:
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
