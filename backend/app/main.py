import secrets
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.errors import UnexpectedErrorMiddleware, register_exception_handlers
from app.api.routers import auth, bookings, events, health
from app.config import Settings
from app.infrastructure.mongo.client import create_client
from app.infrastructure.mongo.setup import ensure_indexes
from app.infrastructure.rate_limiter import SlidingWindowRateLimiter
from app.infrastructure.security.password_hasher import Argon2PasswordHasher


def create_app(settings: Settings) -> FastAPI:
    """Composition root: the one place that wires concrete implementations."""

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        client = create_client(settings)
        # Fail the startup, and so Render's health check, if the database is unreachable.
        await client.admin.command("ping")
        app.state.mongo_client = client
        app.state.database = client[settings.mongodb_db]
        await ensure_indexes(app.state.database)
        try:
            yield
        finally:
            await client.close()

    application = FastAPI(title="Event Ticket Booking API", lifespan=lifespan)
    application.state.settings = settings
    application.state.rate_limiter = SlidingWindowRateLimiter()
    hasher = Argon2PasswordHasher()
    application.state.password_hasher = hasher
    # Hashed once at startup: login verifies against it when an email is unknown.
    application.state.dummy_password_hash = hasher.hash(secrets.token_urlsafe(32))
    # The last middleware added is the outermost, so this one runs inside CORS and
    # its 500s get the CORS headers too.
    application.add_middleware(UnexpectedErrorMiddleware)
    application.add_middleware(
        CORSMiddleware,
        # Exact origins only, no wildcards; CORS is not authentication, every
        # protected endpoint still checks the token (06 §3).
        allow_origins=settings.cors_origins,
        allow_credentials=False,  # Bearer tokens, not cookies
        allow_methods=["GET", "POST", "PUT", "DELETE"],
        allow_headers=["Authorization", "Content-Type", "Idempotency-Key"],
        expose_headers=["X-Request-ID", "Retry-After"],
    )
    register_exception_handlers(application)
    application.include_router(health.router)
    application.include_router(auth.router)
    application.include_router(events.router)
    application.include_router(bookings.router)
    return application


def create_app_from_environment() -> FastAPI:
    """Zero-argument factory for `uvicorn --factory`, which can't pass settings.

    Settings() raises on missing or invalid values, so a misconfigured process
    stops before it serves anything.
    """
    return create_app(Settings())
