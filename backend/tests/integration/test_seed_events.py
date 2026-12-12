from datetime import datetime, timedelta

from fastapi import FastAPI
from httpx import AsyncClient

from app.scripts.seed_events import seed_events
from tests.clock import FrozenClock
from tests.integration.factories import DEFAULT_PASSWORD, auth_headers, register_admin

ADMIN = "admin@example.com"


async def test_adds_sample_events_of_every_category_on_days_to_come(
    client: AsyncClient, app: FastAPI, clock: FrozenClock
) -> None:
    admin = await register_admin(client, app, ADMIN)
    today = clock.now().date()

    await seed_events(client, ADMIN, DEFAULT_PASSWORD, today)

    listed = await client.get("/api/events", headers=auth_headers(admin["access_token"]))
    events = listed.json()["items"]
    assert len(events) == 6
    assert {event["category"] for event in events} == {
        "concert",
        "sports",
        "theatre",
        "conference",
    }
    # Not for a day or two only: the samples must still be there when someone looks later.
    for event in events:
        assert datetime.fromisoformat(event["starts_at"]).date() >= today + timedelta(days=5)


async def test_a_second_run_leaves_events_that_already_exist_alone(
    client: AsyncClient, app: FastAPI, clock: FrozenClock
) -> None:
    admin = await register_admin(client, app, ADMIN)
    headers = auth_headers(admin["access_token"])
    today = clock.now().date()
    await seed_events(client, ADMIN, DEFAULT_PASSWORD, today)
    before = (await client.get("/api/events", headers=headers)).json()
    await client.delete(f"/api/events/{before['items'][0]['id']}", headers=headers)

    report = await seed_events(client, ADMIN, DEFAULT_PASSWORD, today + timedelta(days=1))

    # Only the deleted one comes back, and the others keep their dates.
    after = (await client.get("/api/events", headers=headers)).json()
    assert after["total"] == 6
    assert all(event in after["items"] for event in before["items"][1:])
    assert report[0] == "Added Monsoon Raga: An Evening of Sitar"
    assert report[1] == "Skipped Tughlaq: it already exists"
