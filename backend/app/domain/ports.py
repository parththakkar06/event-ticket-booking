"""Interfaces the services depend on; infrastructure provides the implementations."""

from collections.abc import Awaitable, Callable
from datetime import datetime
from typing import Protocol, TypeVar

from app.domain.models import (
    Booking,
    Event,
    EventChanges,
    EventSearch,
    NewBooking,
    NewEvent,
    Role,
    User,
)

T = TypeVar("T")


class Transaction(Protocol):
    """An open transaction. Services only pass it along; the infrastructure that
    started it is the only code that looks inside."""


class UnitOfWork(Protocol):
    async def run(self, work: Callable[[Transaction], Awaitable[T]]) -> T:
        """Run `work` in one transaction: all of its writes commit, or none do.

        `work` may run more than once (on transient conflicts), so it must have no
        effects outside the database. Raising inside it aborts the transaction.
        """
        ...


class Clock(Protocol):
    """Source of the current time, injected so every time rule is testable."""

    def now(self) -> datetime:
        """The current time, timezone-aware, in UTC."""
        ...


class TokenService(Protocol):
    def issue(self, user_id: str) -> str:
        """A signed access token whose subject is `user_id`."""
        ...

    def subject(self, token: str) -> str:
        """The user id in a valid token. Raises Unauthenticated otherwise."""
        ...


class PasswordHasher(Protocol):
    def hash(self, password: str) -> str:
        """A salted, slow hash of `password`, safe to store."""
        ...

    def verify(self, password: str, password_hash: str) -> bool:
        """Whether `password` matches a hash made by `hash`."""
        ...


class UserRepository(Protocol):
    async def add(
        self, name: str, email: str, password_hash: str, role: Role, now: datetime
    ) -> User:
        """Insert a user and return it with its new id.

        Raises EmailAlreadyRegistered if the (lowercased) email is taken.
        """
        ...

    async def set_role(self, email: str, role: Role) -> bool:
        """Change the role of the user with this (lowercased) email; False if there is none."""
        ...

    async def find_by_email(self, email: str) -> User | None: ...

    async def find_by_id(self, user_id: str) -> User | None:
        """None for an unknown or malformed id."""
        ...


class EventRepository(Protocol):
    async def add(self, new_event: NewEvent, now: datetime) -> Event:
        """Insert an event and return it with its new id.

        Raises EventCodeTaken if the (normalised) code is taken.
        """
        ...

    async def find_by_id(self, event_id: str) -> Event | None:
        """The event with this id, started or not; None if there is none."""
        ...

    async def update(
        self, event_id: str, changes: EventChanges, now: datetime, tx: Transaction
    ) -> Event | None:
        """Replace the editable fields; None if there is no such event.

        Raises EventAlreadyStarted if the event has started (now >= starts_at), and
        EventCodeTaken if the new code belongs to another event.
        """
        ...

    async def add_seats(self, event_id: str, seats: int, now: datetime) -> Event | None:
        """Increase seats_available atomically; None if there is no such event.

        Raises EventAlreadyStarted if the event has started (now >= starts_at).
        """
        ...

    async def search(
        self, search: EventSearch, now: datetime, limit: int, offset: int
    ) -> tuple[list[Event], int]:
        """Upcoming events matching `search`, by starts_at then code, with the total."""
        ...

    async def reserve_seats(
        self, event_id: str, tickets: int, now: datetime, tx: Transaction
    ) -> Event | None:
        """Take `tickets` seats only if that many are left and the event hasn't started.

        Returns the updated event, or None if nothing matched (no such event,
        started, or too few seats); the caller reads the event to tell which.
        """
        ...

    async def return_seats(
        self, event_id: str, tickets: int, now: datetime, tx: Transaction
    ) -> None:
        """Give `tickets` seats back, only while the event hasn't started.

        Raises EventAlreadyStarted if it has (now >= starts_at).
        """
        ...

    async def delete(self, event_id: str, tx: Transaction) -> bool:
        """Remove the event; False if there was no such event."""
        ...


class BookingRepository(Protocol):
    async def add(self, new_booking: NewBooking, tx: Transaction) -> Booking:
        """Store a confirmed booking and return it with its id.

        Raises DuplicateIdempotencyKey if the user already has a booking with its key.
        """
        ...

    async def find_by_id(self, booking_id: str) -> Booking | None: ...

    async def find_by_key(self, user_id: str, idempotency_key: str) -> Booking | None:
        """The booking this user made with this Idempotency-Key, if any."""
        ...

    async def mark_cancelled(
        self, booking_id: str, user_id: str, now: datetime, tx: Transaction
    ) -> Booking | None:
        """Cancel the booking only if it belongs to `user_id` and is still confirmed,
        and return it; None if nothing matched."""
        ...

    async def list_for_user(
        self, user_id: str, limit: int, offset: int
    ) -> tuple[list[Booking], int]:
        """The user's bookings, newest booked_at first, with the total count."""
        ...

    async def has_confirmed_for_event(self, event_id: str, tx: Transaction) -> bool:
        """Whether any confirmed booking points at this event (A6)."""
        ...

    async def refresh_snapshots(self, event: Event, tx: Transaction) -> None:
        """Copy the event's display fields onto all of its bookings (D5). Prices are
        never touched (R16)."""
        ...


class RateLimiter(Protocol):
    def hit(self, key: str, limit: int, now: datetime) -> None:
        """Record one attempt for `key`.

        Raises RateLimited, without recording it, if `limit` attempts were already made
        within the last minute.
        """
        ...

    def reset(self) -> None:
        """Forget every attempt."""
        ...
