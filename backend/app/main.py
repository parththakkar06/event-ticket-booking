from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.api.errors import register_exception_handlers
from app.api.routers import health
from app.config import Settings
from app.infrastructure.mongo.client import create_client


def create_app(settings: Settings | None = None) -> FastAPI:
    """Composition root: the one place that wires concrete implementations."""

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        # Settings are read here rather than at import time, so importing this
        # module (tests, the OpenAPI export) never needs a configured environment.
        resolved = settings if settings is not None else Settings()
        client = create_client(resolved)
        # Fail the startup, and so Render's health check, if the database is unreachable.
        await client.admin.command("ping")
        app.state.mongo_client = client
        app.state.database = client[resolved.mongodb_db]
        try:
            yield
        finally:
            await client.close()

    application = FastAPI(title="Event Ticket Booking API", lifespan=lifespan)
    register_exception_handlers(application)
    application.include_router(health.router)
    return application


app = create_app()
