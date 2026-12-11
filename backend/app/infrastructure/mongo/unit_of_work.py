from collections.abc import Awaitable, Callable
from typing import Any, TypeVar

from pymongo import AsyncMongoClient, ReadPreference
from pymongo.read_concern import ReadConcern
from pymongo.write_concern import WriteConcern

from app.domain.ports import Transaction

T = TypeVar("T")


class MongoUnitOfWork:
    """Runs a service's steps in one MongoDB transaction (ADR-0002, 05 §2)."""

    def __init__(self, client: AsyncMongoClient[dict[str, Any]]) -> None:
        self._client = client

    async def run(self, work: Callable[[Transaction], Awaitable[T]]) -> T:
        async with self._client.start_session() as session:
            # with_transaction retries `work` on transient errors such as write
            # conflicts, so `work` must be safe to run more than once (05 §2).
            return await session.with_transaction(
                work,
                read_concern=ReadConcern("snapshot"),
                write_concern=WriteConcern("majority"),
                read_preference=ReadPreference.PRIMARY,
            )
