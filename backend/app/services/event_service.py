from app.domain.models import Event, NewEvent
from app.domain.ports import Clock, EventRepository


class EventService:
    def __init__(self, events: EventRepository, clock: Clock) -> None:
        self._events = events
        self._clock = clock

    async def create(self, new_event: NewEvent) -> Event:
        return await self._events.add(new_event, now=self._clock.now())
