from typing import Any

from pymongo import AsyncMongoClient

from app.config import DatabaseSettings

type MongoClient = AsyncMongoClient[dict[str, Any]]


def create_client(settings: DatabaseSettings) -> MongoClient:
    # tz_aware: BSON dates come back as aware UTC datetimes, so comparisons with
    # the injected clock never mix naive and aware values (ADR-0019).
    return AsyncMongoClient(settings.mongodb_uri, tz_aware=True)
