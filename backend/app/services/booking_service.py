from datetime import datetime

from app.domain.errors import (
    BookingAlreadyCancelled,
    BookingNotFound,
    DomainError,
    DuplicateIdempotencyKey,
    EventAlreadyStarted,
    EventNotFound,
    IdempotencyKeyReused,
    InsufficientSeats,
    NotBookingOwner,
)
from app.domain.models import Booking, EventSnapshot, NewBooking, User
from app.domain.ports import BookingRepository, Clock, EventRepository, Transaction, UnitOfWork
from app.domain.rules import total_price


class _ReservationRejected(Exception):
    """reserve_seats matched nothing; raised inside the transaction to abort it."""


class _CancelRejected(Exception):
    """mark_cancelled matched nothing; raised inside the transaction to abort it."""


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

    async def book(
        self, user: User, event_id: str, tickets: int, idempotency_key: str | None = None
    ) -> tuple[Booking, bool]:
        """Book tickets. Returns the booking and whether it is new: a request repeated
        with its Idempotency-Key gets the original booking back (05 §5).
        """
        # Captured once, so a retried transaction applies the same rules (05 §2).
        now = self._clock.now()

        if idempotency_key is not None:
            original = await self._bookings.find_by_key(user.id, idempotency_key)
            if original is not None:
                return _replay(original, event_id, tickets), False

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
                    idempotency_key=idempotency_key,
                ),
                tx,
            )

        try:
            return await self._uow.run(work), True
        except _ReservationRejected:
            # Perhaps a twin of this request took the last seats in the meantime.
            if idempotency_key is not None:
                original = await self._bookings.find_by_key(user.id, idempotency_key)
                if original is not None:
                    return _replay(original, event_id, tickets), False
            raise await self._rejection(event_id, now) from None
        except DuplicateIdempotencyKey:
            # The same request, sent twice at once, was stored first. This one's seats
            # went back when its transaction aborted.
            assert idempotency_key is not None
            original = await self._bookings.find_by_key(user.id, idempotency_key)
            assert original is not None  # bookings are never deleted
            return _replay(original, event_id, tickets), False

    async def cancel(self, user: User, booking_id: str) -> Booking:
        # Captured once, so a retried transaction applies the same rules (05 §2).
        now = self._clock.now()

        async def work(tx: Transaction) -> Booking:
            # The status change and the seat return commit together (R42).
            cancelled = await self._bookings.mark_cancelled(booking_id, user.id, now, tx)
            if cancelled is None:
                raise _CancelRejected
            # Raises EventAlreadyStarted once the live event has started, which
            # aborts the transaction, so the booking stays confirmed (R20).
            await self._events.return_seats(cancelled.event_id, cancelled.tickets, now, tx)
            return cancelled

        try:
            return await self._uow.run(work)
        except _CancelRejected:
            raise await self._cancel_rejection(user, booking_id) from None

    async def _cancel_rejection(self, user: User, booking_id: str) -> DomainError:
        """Why mark_cancelled matched nothing, in the order 04 documents (05 §4).

        Exact even though it is read after the transaction: owners never change,
        bookings are never deleted, and cancelled never goes back to confirmed.
        """
        booking = await self._bookings.find_by_id(booking_id)
        if booking is None:
            return BookingNotFound("No booking has this id.")
        # Admins included: only the person who booked may cancel (A4).
        if booking.user_id != user.id:
            return NotBookingOwner("Only the person who booked can cancel this booking.")
        return BookingAlreadyCancelled("This booking is already cancelled.")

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


def _replay(original: Booking, event_id: str, tickets: int) -> Booking:
    if (original.event_id, original.tickets) != (event_id, tickets):
        raise IdempotencyKeyReused("This Idempotency-Key was used for a different booking.")
    return original
