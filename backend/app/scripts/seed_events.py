"""Adds six sample events through the API, as an admin would in the app.

    uv run python -m app.scripts.seed_events --email you@example.com

Asks for the admin's password. Add --api for an API other than the local one. Runs from a
checkout: httpx is a development dependency, so the API's image can't run this.
"""

import argparse
import asyncio
import sys
from datetime import date, datetime, time, timedelta
from getpass import getpass
from typing import Any, NamedTuple
from zoneinfo import ZoneInfo

from httpx import AsyncClient, HTTPError, Response

INDIA = ZoneInfo("Asia/Kolkata")


class SeedError(Exception):
    """The API refused; the message says why."""


class Sample(NamedTuple):
    code: str
    name: str
    venue: str
    category: str
    days_ahead: int
    starts: time
    price_paise: int
    seats: int


SAMPLES = [
    Sample(
        "MONSOON-RAGA",
        "Monsoon Raga: An Evening of Sitar",
        "Shanmukhananda Hall, Mumbai",
        "concert",
        days_ahead=5,
        starts=time(20, 0),
        price_paise=120_000,
        seats=40,
    ),
    Sample(
        "TUGHLAQ-DEL",
        "Tughlaq",
        "Kamani Auditorium, New Delhi",
        "theatre",
        days_ahead=9,
        starts=time(19, 30),
        price_paise=75_000,
        seats=90,
    ),
    # Few enough seats to try out selling out.
    Sample(
        "KABIR-CAFE-BLR",
        "Songs of Kabir, Unplugged",
        "Chowdiah Memorial Hall, Bengaluru",
        "concert",
        days_ahead=14,
        starts=time(19, 0),
        price_paise=85_000,
        seats=4,
    ),
    Sample(
        "KABADDI-PUN",
        "Pune Kabaddi Night: Semi-final",
        "Balewadi Sports Complex, Pune",
        "sports",
        days_ahead=20,
        starts=time(18, 30),
        price_paise=49_900,
        seats=620,
    ),
    Sample(
        "OPEN-REHEARSAL",
        "Open Rehearsal: The Glass Menagerie",
        "Ranga Shankara, Bengaluru",
        "theatre",
        days_ahead=30,
        starts=time(11, 0),
        price_paise=0,
        seats=60,
    ),
    Sample(
        "PYTHON-WEST",
        "Python West",
        "Ahmedabad Management Association, Ahmedabad",
        "conference",
        days_ahead=45,
        starts=time(9, 30),
        price_paise=250_000,
        seats=180,
    ),
]


async def seed_events(client: AsyncClient, email: str, password: str, today: date) -> list[str]:
    """Add the sample events. Returns one line per event, saying what happened to it."""
    login = await client.post("/api/auth/login", json={"email": email, "password": password})
    _stop_if_refused(login)
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    report = []
    for sample in SAMPLES:
        created = await client.post("/api/events", json=_to_request(sample, today), headers=headers)
        if created.status_code == 409 and created.json()["error"]["code"] == "EVENT_CODE_TAKEN":
            report.append(f"Skipped {sample.name}: it already exists")
            continue
        _stop_if_refused(created)
        report.append(f"Added {sample.name}")
    return report


def _stop_if_refused(response: Response) -> None:
    if response.is_success:
        return
    try:
        raise SeedError(response.json()["error"]["message"])
    except (ValueError, KeyError, TypeError):
        # Not from the API itself, such as a proxy's error page.
        raise SeedError(f"The API answered with status {response.status_code}.") from None


def _to_request(sample: Sample, today: date) -> dict[str, Any]:
    day = today + timedelta(days=sample.days_ahead)
    return {
        "code": sample.code,
        "name": sample.name,
        "venue": sample.venue,
        "category": sample.category,
        "starts_at": datetime.combine(day, sample.starts, INDIA).isoformat(),
        "price_paise": sample.price_paise,
        "seats_available": sample.seats,
    }


async def _run(api: str, email: str, password: str) -> list[str]:
    # A hosted API that fell asleep needs up to a minute to start (ADR-0010).
    async with AsyncClient(base_url=api, timeout=90) as client:
        return await seed_events(client, email, password, datetime.now(INDIA).date())


def main() -> None:
    parser = argparse.ArgumentParser(description="Add sample events. Existing ones are skipped.")
    parser.add_argument("--email", required=True, help="an admin's email")
    parser.add_argument("--api", default="http://localhost:8000", help="default: %(default)s")
    arguments = parser.parse_args()
    password = getpass("Admin password: ")
    try:
        report = asyncio.run(_run(arguments.api, arguments.email, password))
    except SeedError as error:
        sys.exit(str(error))
    except HTTPError:
        sys.exit(f"No answer from {arguments.api}. Is the API running?")
    print("\n".join(report))


if __name__ == "__main__":
    main()
