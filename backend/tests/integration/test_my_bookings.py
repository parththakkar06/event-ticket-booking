from datetime import timedelta
from typing import Any

from fastapi import FastAPI
from httpx import AsyncClient

from tests.clock import FrozenClock
from tests.integration.factories import auth_headers, event_payload, register_admin, register_user


async def create_events(client: AsyncClient, app: FastAPI, *events: dict[str, Any]) -> list[Any]:
    headers = auth_headers((await register_admin(client, app))["access_token"])
    created = []
    for overrides in events:
        response = await client.post(
            "/api/events", json=event_payload(**overrides), headers=headers
        )
        assert response.status_code == 201, response.text
        created.append(response.json())
    return created


async def book(client: AsyncClient, event_id: str, tickets: int, token: str) -> Any:
    response = await client.post(
        f"/api/events/{event_id}/book", json={"tickets": tickets}, headers=auth_headers(token)
    )
    assert response.status_code == 201, response.text
    return response.json()


async def test_my_bookings_newest_first_with_snapshot_and_can_cancel(
    client: AsyncClient, app: FastAPI, clock: FrozenClock
) -> None:
    # The frozen clock reads 2026-12-11 10:00 UTC.
    soon, later = await create_events(
        client,
        app,
        {"code": "SOON", "starts_at": "2026-12-11T10:30:00Z"},
        {"code": "LATER", "starts_at": "2026-12-20T13:30:00Z"},
    )
    user = await register_user(client)
    first = await book(client, soon["id"], 1, user["access_token"])
    # SOON starts 30 minutes from now; 45 minutes on it has started (the token
    # is still valid), so its booking can no longer be cancelled.
    clock.advance(timedelta(minutes=45))
    second = await book(client, later["id"], 2, user["access_token"])

    response = await client.get("/api/bookings/me", headers=auth_headers(user["access_token"]))

    assert response.status_code == 200, response.text
    page = response.json()
    assert page["items"] == [{**second, "can_cancel": True}, {**first, "can_cancel": False}]
    assert (page["total"], page["limit"], page["offset"]) == (2, 20, 0)


async def test_my_bookings_paginate(client: AsyncClient, app: FastAPI, clock: FrozenClock) -> None:
    (event,) = await create_events(client, app, {})
    user = await register_user(client)
    booked = []
    for tickets in (1, 2, 3):
        booked.append(await book(client, event["id"], tickets, user["access_token"]))
        clock.advance(timedelta(minutes=1))

    response = await client.get(
        "/api/bookings/me?limit=1&offset=1", headers=auth_headers(user["access_token"])
    )

    page = response.json()
    assert [booking["id"] for booking in page["items"]] == [booked[1]["id"]]
    assert (page["total"], page["limit"], page["offset"]) == (3, 1, 1)


async def test_my_bookings_never_include_another_users(client: AsyncClient, app: FastAPI) -> None:
    (event,) = await create_events(client, app, {})
    asha = await register_user(client, email="asha@example.com")
    ravi = await register_user(client, email="ravi@example.com")
    ashas = await book(client, event["id"], 1, asha["access_token"])
    await book(client, event["id"], 2, ravi["access_token"])

    response = await client.get("/api/bookings/me", headers=auth_headers(asha["access_token"]))

    page = response.json()
    assert [booking["id"] for booking in page["items"]] == [ashas["id"]]
    assert page["total"] == 1
