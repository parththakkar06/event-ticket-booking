"""FastAPI providers: the one place, with main.py, that picks concrete classes.

Tests replace providers here through app.dependency_overrides (for example
get_clock with a FrozenClock).
"""

import hashlib
import logging
from collections.abc import Awaitable, Callable
from typing import Annotated, Any, NamedTuple, cast

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pymongo.asynchronous.database import AsyncDatabase

from app.config import Settings
from app.domain.errors import AdminOnly, RateLimited, Unauthenticated
from app.domain.models import Role, User
from app.domain.ports import (
    BookingRepository,
    Clock,
    EventRepository,
    PasswordHasher,
    RateLimiter,
    TokenService,
    UnitOfWork,
)
from app.infrastructure.clock import SystemClock
from app.infrastructure.mongo.booking_repository import MongoBookingRepository
from app.infrastructure.mongo.event_repository import MongoEventRepository
from app.infrastructure.mongo.unit_of_work import MongoUnitOfWork
from app.infrastructure.mongo.user_repository import MongoUserRepository
from app.infrastructure.security.jwt_tokens import JwtTokenService
from app.services.auth_service import AuthService
from app.services.booking_service import BookingService
from app.services.event_service import EventService

logger = logging.getLogger(__name__)

# app.state is untyped, hence the casts below.


def get_database(request: Request) -> AsyncDatabase[dict[str, Any]]:
    return cast(AsyncDatabase[dict[str, Any]], request.app.state.database)


def get_settings(request: Request) -> Settings:
    return cast(Settings, request.app.state.settings)


def get_password_hasher(request: Request) -> PasswordHasher:
    return cast(PasswordHasher, request.app.state.password_hasher)


def get_dummy_password_hash(request: Request) -> str:
    return cast(str, request.app.state.dummy_password_hash)


def get_clock() -> Clock:
    return SystemClock()


def get_rate_limiter(request: Request) -> RateLimiter:
    return cast(RateLimiter, request.app.state.rate_limiter)


class ClientAddress(NamedTuple):
    value: str
    source: str


def client_address(
    request: Request, settings: Annotated[Settings, Depends(get_settings)]
) -> ClientAddress:
    """The address an attempt is counted against (06 §5).

    Cloudflare sets CF-Connecting-IP and refuses a request that brings its own. A client
    can send its own X-Forwarded-For, so only the entry the last proxy adds is usable,
    and on Render that is a load balancer shared by many visitors.
    """
    if settings.trust_proxy_headers:
        if visitor := request.headers.get("CF-Connecting-IP"):
            return ClientAddress(visitor, "cf-connecting-ip")
        if forwarded := ",".join(request.headers.getlist("X-Forwarded-For")):
            return ClientAddress(forwarded.rsplit(",", maxsplit=1)[-1].strip(), "fallback")
    # None only when the server isn't listening on TCP.
    return ClientAddress(request.client.host if request.client else "unknown", "fallback")


def limit_attempts(action: str, per_minute: int) -> Callable[..., Awaitable[None]]:
    """A dependency allowing `per_minute` requests for `action` from one address (R46)."""

    # async, so it runs on the event loop and not in a thread pool: with no await inside,
    # two requests can't both take the last free attempt.
    async def check(
        limiter: Annotated[RateLimiter, Depends(get_rate_limiter)],
        clock: Annotated[Clock, Depends(get_clock)],
        address: Annotated[ClientAddress, Depends(client_address)],
    ) -> None:
        try:
            limiter.hit(f"{action}:{address.value}", per_minute, clock.now())
        except RateLimited:
            # Enough to recognise a known address without writing it down (06 §5).
            digest = hashlib.sha256(address.value.encode()).hexdigest()[:16]
            logger.warning(
                "Rate limit reached for %s: key from %s, address hash %s",
                action,
                address.source,
                digest,
            )
            raise

    return check


def get_token_service(
    settings: Annotated[Settings, Depends(get_settings)],
    clock: Annotated[Clock, Depends(get_clock)],
) -> TokenService:
    return JwtTokenService(settings.jwt_secret, settings.jwt_expires_minutes, clock)


def get_auth_service(
    database: Annotated[AsyncDatabase[dict[str, Any]], Depends(get_database)],
    hasher: Annotated[PasswordHasher, Depends(get_password_hasher)],
    tokens: Annotated[TokenService, Depends(get_token_service)],
    clock: Annotated[Clock, Depends(get_clock)],
    dummy_password_hash: Annotated[str, Depends(get_dummy_password_hash)],
) -> AuthService:
    return AuthService(MongoUserRepository(database), hasher, tokens, clock, dummy_password_hash)


# auto_error=False: a missing or non-Bearer header comes back as None, so it is
# reported through our own error envelope instead of FastAPI's.
_bearer = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    auth: Annotated[AuthService, Depends(get_auth_service)],
) -> User:
    if credentials is None:
        raise Unauthenticated("A bearer token is required.")
    return await auth.current_user(credentials.credentials)


async def require_admin(user: Annotated[User, Depends(get_current_user)]) -> User:
    # The role comes from the user just loaded from the database, never from the
    # token, so a demotion takes effect on the next request (R45).
    if user.role is not Role.ADMIN:
        raise AdminOnly("Only administrators can do this.")
    return user


def get_event_repository(
    database: Annotated[AsyncDatabase[dict[str, Any]], Depends(get_database)],
) -> EventRepository:
    # Its own provider so fault-injection tests can wrap the real repository (07 §2).
    return MongoEventRepository(database)


def get_unit_of_work(request: Request) -> UnitOfWork:
    return MongoUnitOfWork(request.app.state.mongo_client)


def get_booking_repository(
    database: Annotated[AsyncDatabase[dict[str, Any]], Depends(get_database)],
) -> BookingRepository:
    # Its own provider so fault-injection tests can wrap the real repository (07 §2).
    return MongoBookingRepository(database)


def get_booking_service(
    events: Annotated[EventRepository, Depends(get_event_repository)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
    uow: Annotated[UnitOfWork, Depends(get_unit_of_work)],
    clock: Annotated[Clock, Depends(get_clock)],
) -> BookingService:
    return BookingService(events, bookings, uow, clock)


def get_event_service(
    events: Annotated[EventRepository, Depends(get_event_repository)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
    uow: Annotated[UnitOfWork, Depends(get_unit_of_work)],
    clock: Annotated[Clock, Depends(get_clock)],
) -> EventService:
    return EventService(events, bookings, uow, clock)
