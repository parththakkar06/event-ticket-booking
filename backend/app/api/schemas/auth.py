import re
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, StringConstraints

from app.domain.models import Role, User

# A deliberately simple shape check: one @, no spaces, a dotted domain. Full
# RFC 5322 validation would need a dependency the design doesn't name, and the
# only real proof of an address is mail reaching it, which is out of scope.
_EMAIL_SHAPE = re.compile(r"[^@\s]+@[^@\s.]+(\.[^@\s.]+)+")


def _normalise_email(email: str) -> str:
    # Stored and compared lowercased, so the unique index is case-insensitive (A5).
    normalised = email.strip().lower()
    if len(normalised) > 254 or not _EMAIL_SHAPE.fullmatch(normalised):
        raise ValueError("Must be a valid email address.")
    return normalised


Email = Annotated[str, AfterValidator(_normalise_email)]
# The upper bound stops anyone making us hash megabytes of input (06 §1).
NewPassword = Annotated[str, StringConstraints(min_length=8, max_length=128)]


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    email: Email
    password: NewPassword


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: Email
    # Same upper bound as registration: never hash huge input.
    password: Annotated[str, StringConstraints(min_length=1, max_length=128)]


class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    role: Role

    @classmethod
    def from_user(cls, user: User) -> "UserResponse":
        return cls(id=user.id, name=user.name, email=user.email, role=user.role)


class TokenResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    user: UserResponse
