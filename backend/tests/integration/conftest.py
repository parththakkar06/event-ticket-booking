from collections.abc import AsyncIterator, Iterator

import pytest
from fastapi import FastAPI

from app.api.dependencies import get_clock
from tests.clock import FrozenClock


@pytest.fixture(autouse=True)
async def empty_collections(app: FastAPI) -> AsyncIterator[None]:
    # Empty rather than drop, so indexes and validators created at startup stay.
    database = app.state.database
    for name in await database.list_collection_names():
        await database[name].delete_many({})
    yield


@pytest.fixture(autouse=True)
def fresh_rate_limits(app: FastAPI) -> None:
    app.state.rate_limiter.reset()


@pytest.fixture(autouse=True)
def clock(app: FastAPI) -> Iterator[FrozenClock]:
    # Every integration test runs on a frozen clock it can move (07 §3).
    frozen = FrozenClock()
    app.dependency_overrides[get_clock] = lambda: frozen
    yield frozen
    del app.dependency_overrides[get_clock]
