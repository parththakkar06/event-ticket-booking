from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.api.errors import register_exception_handlers
from app.api.routers import health
from app.config import Settings
from app.infrastructure.mongo.client import create_client


def create_app(settings: Settings) -> FastAPI:
    """Composition root: the one place that wires concrete implementations."""

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        client = create_client(settings)
        # Fail the startup, and so Render's health check, if the database is unreachable.
        await client.admin.command("ping")
        app.state.mongo_client = client
        app.state.database = client[settings.mongodb_db]
        try:
            yield
        finally:
            await client.close()

    application = FastAPI(title="Event Ticket Booking API", lifespan=lifespan)
    register_exception_handlers(application)
    application.include_router(health.router)
    return application


def create_app_from_environment() -> FastAPI:
    """Zero-argument factory for `uvicorn --factory`, which can't pass settings.

    Settings() raises on missing or invalid values, so a misconfigured process
    stops before it serves anything.
    """
    return create_app(Settings())
