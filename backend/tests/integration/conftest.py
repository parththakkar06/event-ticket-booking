from collections.abc import AsyncIterator

import pytest
from fastapi import FastAPI


@pytest.fixture(autouse=True)
async def empty_collections(app: FastAPI) -> AsyncIterator[None]:
    # Empty rather than drop, so indexes and validators created at startup stay.
    database = app.state.database
    for name in await database.list_collection_names():
        await database[name].delete_many({})
    yield
