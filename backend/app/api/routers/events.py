from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status

from app.api.dependencies import get_current_user, get_event_service, require_admin
from app.api.paging import DEFAULT_LIMIT, DEFAULT_OFFSET, Limit, Offset
from app.api.schemas.events import (
    AddSeats,
    EventCreate,
    EventPage,
    EventResponse,
    EventSearchQuery,
    EventUpdate,
)
from app.domain.models import EventSearch
from app.services.event_service import EventService

router = APIRouter(prefix="/api/events")


@router.get("", dependencies=[Depends(get_current_user)])
async def list_events(
    events: Annotated[EventService, Depends(get_event_service)],
    limit: Limit = DEFAULT_LIMIT,
    offset: Offset = DEFAULT_OFFSET,
) -> EventPage:
    return await _page(events, EventSearch(), limit, offset)


@router.post("", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_admin)])
async def create_event(
    body: EventCreate,
    response: Response,
    events: Annotated[EventService, Depends(get_event_service)],
) -> EventResponse:
    event = await events.create(body.to_new_event())
    response.headers["Location"] = f"/api/events/{event.id}"
    return EventResponse.from_event(event)


# Declared before /{event_id}, which would otherwise take "search" as an id.
@router.get("/search", dependencies=[Depends(get_current_user)])
async def search_events(
    criteria: Annotated[EventSearchQuery, Query()],
    events: Annotated[EventService, Depends(get_event_service)],
    limit: Limit = DEFAULT_LIMIT,
    offset: Offset = DEFAULT_OFFSET,
) -> EventPage:
    return await _page(events, criteria.to_search(), limit, offset)


@router.get("/{event_id}", dependencies=[Depends(get_current_user)])
async def get_event(
    event_id: str, events: Annotated[EventService, Depends(get_event_service)]
) -> EventResponse:
    return EventResponse.from_event(await events.get(event_id))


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


async def _page(events: EventService, search: EventSearch, limit: int, offset: int) -> EventPage:
    # The list is a search with no filters (04 §5), so both build pages the same way.
    items, total = await events.search(search, limit, offset)
    return EventPage(
        items=[EventResponse.from_event(event) for event in items],
        total=total,
        limit=limit,
        offset=offset,
    )
