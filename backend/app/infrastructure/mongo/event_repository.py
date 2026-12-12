import re
from datetime import datetime
from typing import Any, cast

from bson import ObjectId
from pymongo import ReturnDocument
from pymongo.asynchronous.client_session import AsyncClientSession
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import DuplicateKeyError

from app.domain.errors import EventAlreadyStarted, EventCodeTaken
from app.domain.models import Category, Event, EventChanges, EventSearch, NewEvent
from app.domain.ports import Transaction


def build_search_filter(search: EventSearch, now: datetime) -> dict[str, Any]:
    """Translate typed search criteria into one MongoDB filter document.

    Only typed values reach the filter, never request dicts, so operator
    injection such as {"$ne": ""} is impossible (06 §6). Top-level keys of a
    filter document are ANDed by MongoDB.
    """
    # Upcoming only (A14); the date range can narrow this but never widen it.
    starts_at: dict[str, datetime] = {"$gt": now}
    if search.date_from is not None:
        starts_at["$gte"] = search.date_from
    if search.date_to is not None:
        starts_at["$lte"] = search.date_to
    mongo_filter: dict[str, Any] = {"starts_at": starts_at}

    if search.name is not None:
        mongo_filter["name"] = _contains_ignoring_case(search.name)
    if search.venue is not None:
        mongo_filter["venue"] = _contains_ignoring_case(search.venue)
    if search.category is not None:
        mongo_filter["category"] = search.category.value

    price: dict[str, int] = {}
    if search.min_price_paise is not None:
        price["$gte"] = search.min_price_paise
    if search.max_price_paise is not None:
        price["$lte"] = search.max_price_paise
    if price:
        mongo_filter["price_paise"] = price

    return mongo_filter


def _contains_ignoring_case(text: str) -> dict[str, str]:
    # re.escape makes the user's text a literal substring, so it can't inject
    # regex syntax or a catastrophic-backtracking pattern (A21).
    return {"$regex": re.escape(text), "$options": "i"}


class MongoEventRepository:
    def __init__(self, database: AsyncDatabase[dict[str, Any]]) -> None:
        self._events = database["events"]

    async def add(self, new_event: NewEvent, now: datetime) -> Event:
        document: dict[str, Any] = {
            "code": new_event.code,
            "name": new_event.name,
            "venue": new_event.venue,
            "category": new_event.category.value,
            "starts_at": new_event.starts_at,
            "price_paise": new_event.price_paise,
            "seats_available": new_event.seats_available,
            "created_at": now,
            "updated_at": now,
        }
        try:
            result = await self._events.insert_one(document)
        except DuplicateKeyError as error:
            raise _code_taken(new_event.code) from error
        return _to_event({**document, "_id": result.inserted_id})

    async def find_by_id(self, event_id: str) -> Event | None:
        object_id = _object_id(event_id)
        if object_id is None:
            return None
        document = await self._events.find_one({"_id": object_id})
        return None if document is None else _to_event(document)

    async def update(
        self, event_id: str, changes: EventChanges, now: datetime, tx: Transaction
    ) -> Event | None:
        session = cast(AsyncClientSession, tx)
        object_id = _object_id(event_id)
        if object_id is None:
            return None
        try:
            # The start-time guard is part of the filter, so the check and the
            # write are one atomic operation (A7).
            document = await self._events.find_one_and_update(
                {"_id": object_id, "starts_at": {"$gt": now}},
                {
                    "$set": {
                        "code": changes.code,
                        "name": changes.name,
                        "venue": changes.venue,
                        "category": changes.category.value,
                        "starts_at": changes.starts_at,
                        "price_paise": changes.price_paise,
                        "updated_at": now,
                    }
                },
                return_document=ReturnDocument.AFTER,
                session=session,
            )
        except DuplicateKeyError as error:
            raise _code_taken(changes.code) from error
        if document is None:
            await self._raise_if_exists(object_id, session)
            return None
        return _to_event(document)

    async def add_seats(self, event_id: str, seats: int, now: datetime) -> Event | None:
        object_id = _object_id(event_id)
        if object_id is None:
            return None
        # $inc on the server, so concurrent bookings and top-ups never lose a write;
        # the start-time guard is in the same filter (A7).
        document = await self._events.find_one_and_update(
            {"_id": object_id, "starts_at": {"$gt": now}},
            {"$inc": {"seats_available": seats}, "$set": {"updated_at": now}},
            return_document=ReturnDocument.AFTER,
        )
        if document is None:
            await self._raise_if_exists(object_id)
            return None
        return _to_event(document)

    async def search(
        self, search: EventSearch, now: datetime, limit: int, offset: int
    ) -> tuple[list[Event], int]:
        mongo_filter = build_search_filter(search, now)
        # code breaks ties so the order, and therefore paging, is stable (04 §5).
        cursor = (
            self._events.find(mongo_filter)
            .sort([("starts_at", 1), ("code", 1)])
            .skip(offset)
            .limit(limit)
        )
        events = [_to_event(document) async for document in cursor]
        return events, await self._events.count_documents(mongo_filter)

    async def _raise_if_exists(
        self, object_id: ObjectId, session: AsyncClientSession | None = None
    ) -> None:
        # Called when a write guarded by "starts_at > now" matched nothing: either
        # the event doesn't exist (the caller returns None) or it has started.
        if await self._events.count_documents({"_id": object_id}, limit=1, session=session):
            raise EventAlreadyStarted("This event has already started.")

    async def reserve_seats(
        self, event_id: str, tickets: int, now: datetime, tx: Transaction
    ) -> Event | None:
        object_id = _object_id(event_id)
        if object_id is None:
            return None
        # The checks live in the filter, so check and decrement are one atomic
        # operation: two requests for the last seats can't both match (05 §3).
        document = await self._events.find_one_and_update(
            {
                "_id": object_id,
                "seats_available": {"$gte": tickets},
                "starts_at": {"$gt": now},
            },
            {"$inc": {"seats_available": -tickets}, "$set": {"updated_at": now}},
            return_document=ReturnDocument.AFTER,
            session=cast(AsyncClientSession, tx),
        )
        return None if document is None else _to_event(document)

    async def return_seats(
        self, event_id: str, tickets: int, now: datetime, tx: Transaction
    ) -> None:
        session = cast(AsyncClientSession, tx)
        object_id = ObjectId(event_id)
        # The live event decides whether it has started, never a booking's
        # snapshot (R20, D5); the check is part of the write (05 §4).
        result = await self._events.update_one(
            {"_id": object_id, "starts_at": {"$gt": now}},
            {"$inc": {"seats_available": tickets}, "$set": {"updated_at": now}},
            session=session,
        )
        if result.matched_count == 0:
            await self._raise_if_exists(object_id, session)
            # A confirmed booking's event always exists (I5); if not, fail loudly.
            raise RuntimeError(f"Event {event_id} of a confirmed booking is missing.")

    async def delete(self, event_id: str, tx: Transaction) -> bool:
        object_id = _object_id(event_id)
        if object_id is None:
            return False
        result = await self._events.delete_one(
            {"_id": object_id}, session=cast(AsyncClientSession, tx)
        )
        return result.deleted_count == 1


def _object_id(event_id: str) -> ObjectId | None:
    # A malformed id can't match any event, so callers treat it as "not found"
    # (404), never as a validation error (04 §1).
    return ObjectId(event_id) if ObjectId.is_valid(event_id) else None


def _code_taken(code: str) -> EventCodeTaken:
    # uniq_code is the only unique index on events besides _id, so a
    # DuplicateKeyError here always means the code clashes with another event.
    return EventCodeTaken(f"An event with code {code} already exists.")


def _to_event(document: dict[str, Any]) -> Event:
    return Event(
        id=str(document["_id"]),
        code=document["code"],
        name=document["name"],
        venue=document["venue"],
        category=Category(document["category"]),
        starts_at=document["starts_at"],
        price_paise=document["price_paise"],
        seats_available=document["seats_available"],
    )
