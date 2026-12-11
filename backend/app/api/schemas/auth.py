from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, StringConstraints

from app.domain.models import Role, User


def _normalise_email(email: str) -> str:
    # Stored and compared lowercased, so the unique index is case-insensitive (A5).
    return email.strip().lower()


Email = Annotated[str, AfterValidator(_normalise_email)]


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    email: Email
    password: str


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
