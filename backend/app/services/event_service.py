from app.domain.errors import EventNotFound, InvalidField
from app.domain.models import Event, EventChanges, NewEvent
from app.domain.ports import Clock, EventRepository


class EventService:
    def __init__(self, events: EventRepository, clock: Clock) -> None:
        self._events = events
        self._clock = clock

    async def create(self, new_event: NewEvent) -> Event:
        now = self._clock.now()
        # Checked here, not in the schema, because "now" comes from the injected clock.
        if new_event.starts_at <= now:
            raise InvalidField("starts_at", "Must be in the future.")
        return await self._events.add(new_event, now=now)

    async def update(self, event_id: str, changes: EventChanges) -> Event:
        event = await self._events.update(event_id, changes, now=self._clock.now())
        if event is None:
            raise EventNotFound("No event has this id.")
        return event

    async def add_seats(self, event_id: str, seats: int) -> Event:
        event = await self._events.add_seats(event_id, seats, now=self._clock.now())
        if event is None:
            raise EventNotFound("No event has this id.")
        return event

    async def delete(self, event_id: str) -> None:
        # The confirmed-bookings check (R10, A6) arrives with bookings (T056).
        if not await self._events.delete(event_id):
            raise EventNotFound("No event has this id.")
