from typing import Any, cast

from bson import ObjectId
from pymongo.asynchronous.client_session import AsyncClientSession
from pymongo.asynchronous.database import AsyncDatabase

from app.domain.models import Booking, BookingStatus, Category, EventSnapshot, NewBooking
from app.domain.ports import Transaction


class MongoBookingRepository:
    def __init__(self, database: AsyncDatabase[dict[str, Any]]) -> None:
        self._bookings = database["bookings"]

    async def add(self, new_booking: NewBooking, tx: Transaction) -> Booking:
        snapshot = new_booking.event
        document: dict[str, Any] = {
            "user_id": ObjectId(new_booking.user_id),
            "event_id": ObjectId(new_booking.event_id),
            "event": {
                "code": snapshot.code,
                "name": snapshot.name,
                "venue": snapshot.venue,
                "category": snapshot.category.value,
                "starts_at": snapshot.starts_at,
            },
            "tickets": new_booking.tickets,
            "unit_price_paise": new_booking.unit_price_paise,
            "total_price_paise": new_booking.total_price_paise,
            "status": BookingStatus.CONFIRMED.value,
            "booked_at": new_booking.booked_at,
            "cancelled_at": None,
        }
        result = await self._bookings.insert_one(document, session=cast(AsyncClientSession, tx))
        return _to_booking({**document, "_id": result.inserted_id})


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
