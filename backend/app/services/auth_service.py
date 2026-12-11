from dataclasses import dataclass

from app.domain.errors import InvalidCredentials, Unauthenticated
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
        dummy_password_hash: str,
    ) -> None:
        self._users = users
        self._hasher = hasher
        self._tokens = tokens
        self._clock = clock
        self._dummy_password_hash = dummy_password_hash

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

    async def login(self, email: str, password: str) -> Authenticated:
        user = await self._users.find_by_email(email)
        # One error for both cases, so the response doesn't reveal which emails exist.
        if user is None:
            # Still pay for one Argon2 verification, so an unknown email isn't
            # answered measurably faster than a wrong password (06 §1).
            self._hasher.verify(password, self._dummy_password_hash)
            raise InvalidCredentials("Incorrect email or password.")
        if not self._hasher.verify(password, user.password_hash):
            raise InvalidCredentials("Incorrect email or password.")
        return Authenticated(user=user, access_token=self._tokens.issue(user.id))

    async def current_user(self, access_token: str) -> User:
        """The user a token belongs to, loaded fresh so role changes apply at once (R45)."""
        user = await self._users.find_by_id(self._tokens.subject(access_token))
        if user is None:
            raise Unauthenticated("The account for this token no longer exists.")
        return user
