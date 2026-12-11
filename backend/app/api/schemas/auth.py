from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    EmailStr,
    StringConstraints,
)

from app.domain.models import Role, User


def _strip(value: object) -> object:
    # Before EmailStr, which would reject the surrounding spaces of " a@b.com ".
    return value.strip() if isinstance(value, str) else value


def _lowercase(email: str) -> str:
    # Stored and compared lowercased, so the unique index is case-insensitive (A5).
    return email.lower()


# EmailStr uses email-validator (format and the 254-char limit, no DNS lookups).
Email = Annotated[EmailStr, BeforeValidator(_strip), AfterValidator(_lowercase)]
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
