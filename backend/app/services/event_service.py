from app.domain.errors import InvalidField
from app.domain.models import Event, NewEvent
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
