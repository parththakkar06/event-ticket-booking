from typing import ClassVar


class DomainError(Exception):
    """A broken business rule. Each subclass carries a stable `code`.

    The domain knows nothing about HTTP; api/errors.py maps codes to statuses.
    """

    code: ClassVar[str]

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class Unauthenticated(DomainError):
    code = "UNAUTHENTICATED"


class AdminOnly(DomainError):
    code = "ADMIN_ONLY"


class InvalidCredentials(DomainError):
    code = "INVALID_CREDENTIALS"


class EventCodeTaken(DomainError):
    code = "EVENT_CODE_TAKEN"


class EmailAlreadyRegistered(DomainError):
    code = "EMAIL_ALREADY_REGISTERED"
