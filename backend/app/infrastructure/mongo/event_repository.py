import re
from datetime import datetime
from typing import Any

from app.domain.models import EventSearch


def build_search_filter(search: EventSearch, now: datetime) -> dict[str, Any]:
    """Translate typed search criteria into one MongoDB filter document.

    Only typed values reach the filter, never request dicts, so operator
    injection such as {"$ne": ""} is impossible (06 §6). Top-level keys of a
    filter document are ANDed by MongoDB.
    """
    # Upcoming only (A14); the date range can narrow this but never widen it.
    starts_at: dict[str, datetime] = {"$gt": now}
    if search.date_from is not None:
        starts_at["$gte"] = search.date_from
    if search.date_to is not None:
        starts_at["$lte"] = search.date_to
    mongo_filter: dict[str, Any] = {"starts_at": starts_at}

    if search.name is not None:
        mongo_filter["name"] = _contains_ignoring_case(search.name)
    if search.venue is not None:
        mongo_filter["venue"] = _contains_ignoring_case(search.venue)
    if search.category is not None:
        mongo_filter["category"] = search.category.value

    price: dict[str, int] = {}
    if search.min_price_paise is not None:
        price["$gte"] = search.min_price_paise
    if search.max_price_paise is not None:
        price["$lte"] = search.max_price_paise
    if price:
        mongo_filter["price_paise"] = price

    return mongo_filter


def _contains_ignoring_case(text: str) -> dict[str, str]:
    # re.escape makes the user's text a literal substring, so it can't inject
    # regex syntax or a catastrophic-backtracking pattern (A21).
    return {"$regex": re.escape(text), "$options": "i"}
