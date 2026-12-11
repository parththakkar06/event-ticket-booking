from datetime import datetime

from app.domain.errors import EventNotFound, InvalidField
from app.domain.models import Event, EventChanges, EventSearch, NewEvent
from app.domain.ports import Clock, EventRepository


class EventService:
    def __init__(self, events: EventRepository, clock: Clock) -> None:
        self._events = events
        self._clock = clock

    async def create(self, new_event: NewEvent) -> Event:
        now = self._clock.now()
        _require_future(new_event.starts_at, now)
        return await self._events.add(new_event, now=now)

    async def get(self, event_id: str) -> Event:
        event = await self._events.find_by_id(event_id)
        if event is None:
            raise EventNotFound("No event has this id.")
        return event

    async def update(self, event_id: str, changes: EventChanges) -> Event:
        now = self._clock.now()
        _require_future(changes.starts_at, now)
        event = await self._events.update(event_id, changes, now=now)
        if event is None:
            raise EventNotFound("No event has this id.")
        return event

    async def add_seats(self, event_id: str, seats: int) -> Event:
        event = await self._events.add_seats(event_id, seats, now=self._clock.now())
        if event is None:
            raise EventNotFound("No event has this id.")
        return event

    async def search(self, search: EventSearch, limit: int, offset: int) -> tuple[list[Event], int]:
        return await self._events.search(search, self._clock.now(), limit, offset)

    async def delete(self, event_id: str) -> None:
        # The confirmed-bookings check (R10, A6) arrives with bookings (T056).
        if not await self._events.delete(event_id):
            raise EventNotFound("No event has this id.")


def _require_future(starts_at: datetime, now: datetime) -> None:
    # Checked here, not in the schema, because "now" comes from the injected clock.
    # Create and update share the rule (R44).
    if starts_at <= now:
        raise InvalidField("starts_at", "Must be in the future.")
