from fastapi import FastAPI
from pymongo.asynchronous.client_session import AsyncClientSession


async def test_database_supports_multi_document_transactions(app: FastAPI) -> None:
    # Booking and cancelling depend on transactions (R42), which need a replica
    # set. Without one this test fails at once instead of hiding behind later,
    # more confusing failures.
    client = app.state.mongo_client
    database = app.state.database

    async def write_two_collections(session: AsyncClientSession) -> None:
        await database["tx_probe_a"].insert_one({"probe": 1}, session=session)
        await database["tx_probe_b"].insert_one({"probe": 1}, session=session)

    async with client.start_session() as session:
        await session.with_transaction(write_two_collections)

    assert await database["tx_probe_a"].count_documents({}) == 1
    assert await database["tx_probe_b"].count_documents({}) == 1
