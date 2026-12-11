from dataclasses import dataclass

from app.domain.models import Role, User
from app.domain.ports import Clock, PasswordHasher, TokenService, UserRepository


@dataclass(frozen=True)
class Authenticated:
    """A user together with a fresh access token for them."""

    user: User
    access_token: str


class AuthService:
    def __init__(
        self,
        users: UserRepository,
        hasher: PasswordHasher,
        tokens: TokenService,
        clock: Clock,
    ) -> None:
        self._users = users
        self._hasher = hasher
        self._tokens = tokens
        self._clock = clock

    async def register(self, name: str, email: str, password: str) -> Authenticated:
        # Always a plain user: admins are made only by the CLI script (A1).
        user = await self._users.add(
            name=name,
            email=email,
            password_hash=self._hasher.hash(password),
            role=Role.USER,
            now=self._clock.now(),
        )
        return Authenticated(user=user, access_token=self._tokens.issue(user.id))
