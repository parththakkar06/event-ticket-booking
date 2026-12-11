from datetime import datetime
from typing import Any

from app.domain.models import EventSearch


def build_search_filter(search: EventSearch, now: datetime) -> dict[str, Any]:
    raise NotImplementedError
