from typing import ClassVar


class DomainError(Exception):
    """A broken business rule. Each subclass carries a stable `code`.

    The domain knows nothing about HTTP; api/errors.py maps codes to statuses.
    """

    code: ClassVar[str]

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class InvalidField(DomainError):
    """A field that is well-formed but breaks a rule needing state, such as the clock.

    Reported exactly like a schema validation error, so clients see one shape (04 §2).
    """

    code = "VALIDATION_ERROR"

    def __init__(self, field: str, message: str) -> None:
        super().__init__("The request has invalid fields.")
        self.field = field
        self.field_message = message


class Unauthenticated(DomainError):
    code = "UNAUTHENTICATED"


class AdminOnly(DomainError):
    code = "ADMIN_ONLY"


class InvalidCredentials(DomainError):
    code = "INVALID_CREDENTIALS"


class EventNotFound(DomainError):
    code = "EVENT_NOT_FOUND"


class EventAlreadyStarted(DomainError):
    code = "EVENT_ALREADY_STARTED"


class EventHasBookings(DomainError):
    code = "EVENT_HAS_BOOKINGS"


class BookingNotFound(DomainError):
    code = "BOOKING_NOT_FOUND"


class NotBookingOwner(DomainError):
    code = "NOT_BOOKING_OWNER"


class BookingAlreadyCancelled(DomainError):
    code = "BOOKING_ALREADY_CANCELLED"


class InsufficientSeats(DomainError):
    code = "INSUFFICIENT_SEATS"


class IdempotencyKeyReused(DomainError):
    code = "IDEMPOTENCY_KEY_REUSED"


class EventCodeTaken(DomainError):
    code = "EVENT_CODE_TAKEN"


class EmailAlreadyRegistered(DomainError):
    code = "EMAIL_ALREADY_REGISTERED"


class RateLimited(DomainError):
    code = "RATE_LIMITED"

    def __init__(self, retry_after_seconds: int) -> None:
        super().__init__("Too many attempts. Try again later.")
        self.retry_after_seconds = retry_after_seconds


class DuplicateIdempotencyKey(Exception):
    """A concurrent request stored this key first. The service replays that booking, so
    clients never see this (05 §5)."""
