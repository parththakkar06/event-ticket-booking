import re
from datetime import UTC, datetime, timedelta

from app.domain.models import Category, EventSearch
from app.infrastructure.mongo.event_repository import build_search_filter

NOW = datetime(2026, 12, 11, 10, 0, tzinfo=UTC)


def test_no_criteria_still_returns_only_upcoming_events() -> None:
    assert build_search_filter(EventSearch(), NOW) == {"starts_at": {"$gt": NOW}}


def test_text_is_matched_literally_and_case_insensitively() -> None:
    mongo_filter = build_search_filter(EventSearch(name="Rock.*(Live"), NOW)

    name = mongo_filter["name"]
    assert name["$options"] == "i"
    # The pattern only matches the literal text, so user input can't inject
    # regex syntax (or a catastrophic-backtracking pattern).
    assert re.search(name["$regex"], "the ROCK.*(LIVE tour", re.IGNORECASE)
    assert not re.search(name["$regex"], "Rock and roll (Live)", re.IGNORECASE)


def test_all_criteria_are_combined() -> None:
    date_from = NOW + timedelta(days=1)
    date_to = NOW + timedelta(days=30)

    mongo_filter = build_search_filter(
        EventSearch(
            name="cold",
            venue="mumbai",
            category=Category.CONCERT,
            date_from=date_from,
            date_to=date_to,
            min_price_paise=100_00,
            max_price_paise=5_000_00,
        ),
        NOW,
    )

    # Separate top-level keys in one filter document are ANDed by MongoDB.
    assert mongo_filter == {
        "starts_at": {"$gt": NOW, "$gte": date_from, "$lte": date_to},
        "name": {"$regex": "cold", "$options": "i"},
        "venue": {"$regex": "mumbai", "$options": "i"},
        "category": "concert",
        "price_paise": {"$gte": 100_00, "$lte": 5_000_00},
    }


def test_a_past_date_from_never_lets_started_events_through() -> None:
    mongo_filter = build_search_filter(EventSearch(date_from=NOW - timedelta(days=7)), NOW)

    assert mongo_filter["starts_at"]["$gt"] == NOW
