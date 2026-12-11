from collections.abc import AsyncIterator
from typing import Any

import pytest
from fastapi import FastAPI
from httpx import AsyncClient
from pymongo import AsyncMongoClient

from app.api.dependencies import get_database


async def test_health_returns_ok_when_database_answers_ping(client: AsyncClient) -> None:
    response = await client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


@pytest.fixture
async def unreachable_database(app: FastAPI) -> AsyncIterator[None]:
    # A real client pointed at a port nothing listens on, with a short timeout,
    # so the ping genuinely fails rather than being faked. Swapped in through a
    # dependency override: monkeypatch.setattr can't restore attributes of
    # Starlette's State and would delete app.state.database for later tests.
    dead_client: AsyncMongoClient[dict[str, Any]] = AsyncMongoClient(
        "mongodb://localhost:1/?directConnection=true", serverSelectionTimeoutMS=300
    )
    app.dependency_overrides[get_database] = lambda: dead_client["unreachable"]
    yield
    del app.dependency_overrides[get_database]
    await dead_client.close()


@pytest.mark.usefixtures("unreachable_database")
async def test_health_returns_503_when_database_ping_fails(client: AsyncClient) -> None:
    response = await client.get("/api/health")

    assert response.status_code == 503
    assert response.json()["error"]["code"] == "SERVICE_UNAVAILABLE"
