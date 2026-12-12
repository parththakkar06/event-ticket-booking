from datetime import datetime
from typing import Any, cast

from bson import ObjectId
from pymongo import ReturnDocument
from pymongo.asynchronous.client_session import AsyncClientSession
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import DuplicateKeyError

from app.domain.errors import DuplicateIdempotencyKey
from app.domain.models import Booking, BookingStatus, Category, Event, EventSnapshot, NewBooking
from app.domain.ports import Transaction


class MongoBookingRepository:
    def __init__(self, database: AsyncDatabase[dict[str, Any]]) -> None:
        self._bookings = database["bookings"]

    async def add(self, new_booking: NewBooking, tx: Transaction) -> Booking:
        snapshot = new_booking.event
        document: dict[str, Any] = {
            "user_id": ObjectId(new_booking.user_id),
            "event_id": ObjectId(new_booking.event_id),
            "event": _snapshot_document(snapshot),
            "tickets": new_booking.tickets,
            "unit_price_paise": new_booking.unit_price_paise,
            "total_price_paise": new_booking.total_price_paise,
            "status": BookingStatus.CONFIRMED.value,
            "booked_at": new_booking.booked_at,
            "cancelled_at": None,
        }
        if new_booking.idempotency_key is not None:
            document["idempotency_key"] = new_booking.idempotency_key
        try:
            result = await self._bookings.insert_one(document, session=cast(AsyncClientSession, tx))
        except DuplicateKeyError as error:
            raise DuplicateIdempotencyKey from error
        return _to_booking({**document, "_id": result.inserted_id})

    async def find_by_id(self, booking_id: str) -> Booking | None:
        # A malformed id can't match any booking: "not found" (404), never 422.
        if not ObjectId.is_valid(booking_id):
            return None
        document = await self._bookings.find_one({"_id": ObjectId(booking_id)})
        return None if document is None else _to_booking(document)

    async def find_by_key(self, user_id: str, idempotency_key: str) -> Booking | None:
        document = await self._bookings.find_one(
            {"user_id": ObjectId(user_id), "idempotency_key": idempotency_key}
        )
        return None if document is None else _to_booking(document)

    async def mark_cancelled(
        self, booking_id: str, user_id: str, now: datetime, tx: Transaction
    ) -> Booking | None:
        if not ObjectId.is_valid(booking_id):
            return None
        # Owner and status are in the filter, so of two concurrent cancels only one
        # can match (R43, 05 §4).
        document = await self._bookings.find_one_and_update(
            {
                "_id": ObjectId(booking_id),
                "user_id": ObjectId(user_id),
                "status": BookingStatus.CONFIRMED.value,
            },
            {"$set": {"status": BookingStatus.CANCELLED.value, "cancelled_at": now}},
            return_document=ReturnDocument.AFTER,
            session=cast(AsyncClientSession, tx),
        )
        return None if document is None else _to_booking(document)

    async def list_for_user(
        self, user_id: str, limit: int, offset: int
    ) -> tuple[list[Booking], int]:
        mine = {"user_id": ObjectId(user_id)}
        # _id breaks ties between bookings made in the same instant, so paging
        # is stable.
        cursor = (
            self._bookings.find(mine)
            .sort([("booked_at", -1), ("_id", -1)])
            .skip(offset)
            .limit(limit)
        )
        bookings = [_to_booking(document) async for document in cursor]
        return bookings, await self._bookings.count_documents(mine)

    async def has_confirmed_for_event(self, event_id: str, tx: Transaction) -> bool:
        if not ObjectId.is_valid(event_id):
            return False
        found = await self._bookings.count_documents(
            {"event_id": ObjectId(event_id), "status": BookingStatus.CONFIRMED.value},
            limit=1,
            session=cast(AsyncClientSession, tx),
        )
        return found > 0

    async def refresh_snapshots(self, event: Event, tx: Transaction) -> None:
        await self._bookings.update_many(
            {"event_id": ObjectId(event.id)},
            {"$set": {"event": _snapshot_document(EventSnapshot.of(event))}},
            session=cast(AsyncClientSession, tx),
        )


def _snapshot_document(snapshot: EventSnapshot) -> dict[str, Any]:
    return {
        "code": snapshot.code,
        "name": snapshot.name,
        "venue": snapshot.venue,
        "category": snapshot.category.value,
        "starts_at": snapshot.starts_at,
    }


def _to_booking(document: dict[str, Any]) -> Booking:
    snapshot = document["event"]
    return Booking(
        id=str(document["_id"]),
        user_id=str(document["user_id"]),
        event_id=str(document["event_id"]),
        event=EventSnapshot(
            code=snapshot["code"],
            name=snapshot["name"],
            venue=snapshot["venue"],
            category=Category(snapshot["category"]),
            starts_at=snapshot["starts_at"],
        ),
        tickets=document["tickets"],
        unit_price_paise=document["unit_price_paise"],
        total_price_paise=document["total_price_paise"],
        status=BookingStatus(document["status"]),
        booked_at=document["booked_at"],
        cancelled_at=document["cancelled_at"],
    )
