from typing import Annotated

from fastapi import APIRouter, Depends, Response, status

from app.api.dependencies import get_event_service, require_admin
from app.api.schemas.events import AddSeats, EventCreate, EventResponse, EventUpdate
from app.services.event_service import EventService

router = APIRouter(prefix="/api/events")


@router.post("", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_admin)])
async def create_event(
    body: EventCreate,
    response: Response,
    events: Annotated[EventService, Depends(get_event_service)],
) -> EventResponse:
    event = await events.create(body.to_new_event())
    response.headers["Location"] = f"/api/events/{event.id}"
    return EventResponse.from_event(event)


@router.put("/{event_id}", dependencies=[Depends(require_admin)])
async def update_event(
    event_id: str,
    body: EventUpdate,
    events: Annotated[EventService, Depends(get_event_service)],
) -> EventResponse:
    return EventResponse.from_event(await events.update(event_id, body.to_changes()))


@router.delete(
    "/{event_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(require_admin)]
)
async def delete_event(
    event_id: str,
    events: Annotated[EventService, Depends(get_event_service)],
) -> None:
    await events.delete(event_id)


@router.post("/{event_id}/add-seats", dependencies=[Depends(require_admin)])
async def add_seats(
    event_id: str,
    body: AddSeats,
    events: Annotated[EventService, Depends(get_event_service)],
) -> EventResponse:
    return EventResponse.from_event(await events.add_seats(event_id, body.seats))
