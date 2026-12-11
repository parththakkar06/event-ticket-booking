import os
import uuid
from collections.abc import AsyncIterator

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.config import Settings
from app.main import create_app

TEST_MONGODB_URI = os.environ.get(
    "TEST_MONGODB_URI", "mongodb://localhost:27017/?directConnection=true"
)


@pytest.fixture(scope="session")
def settings() -> Settings:
    # A fresh database per run, so runs never see each other's data.
    return Settings(
        mongodb_uri=TEST_MONGODB_URI,
        mongodb_db=f"event_booking_test_{uuid.uuid4().hex}",
        cors_origins=["http://localhost:5173"],
        # Test-only signing key, never used outside the test run.
        jwt_secret="integration-test-signing-key-not-a-real-secret-0",
    )


@pytest.fixture(scope="session")
async def app(settings: Settings) -> AsyncIterator[FastAPI]:
    application = create_app(settings)
    # ASGITransport does not run the lifespan, so run it here, once per session.
    async with application.router.lifespan_context(application):
        yield application
        await application.state.mongo_client.drop_database(settings.mongodb_db)


@pytest.fixture
async def client(app: FastAPI) -> AsyncIterator[AsyncClient]:
    # raise_app_exceptions=False: an unhandled error reaches the test as the 500
    # a real client would get, rather than as a Python exception.
    transport = ASGITransport(app=app, raise_app_exceptions=False)
    async with AsyncClient(transport=transport, base_url="http://test") as c:
        yield c
