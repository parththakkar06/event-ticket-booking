import math
from collections import defaultdict, deque
from datetime import datetime, timedelta

from app.domain.errors import RateLimited

WINDOW = timedelta(seconds=60)


class SlidingWindowRateLimiter:
    """Counts hits per key in this process's memory (ADR-0009)."""

    def __init__(self) -> None:
        self._hits: defaultdict[str, deque[datetime]] = defaultdict(deque)

    @property
    def tracked_keys(self) -> int:
        """How many keys are held in memory."""
        return len(self._hits)

    def hit(self, key: str, limit: int, now: datetime) -> None:
        """Record one attempt for `key`. Raises RateLimited once `limit` is used up."""
        hits = self._hits[key]
        while hits and hits[0] + WINDOW <= now:
            hits.popleft()
        if len(hits) >= limit:
            wait = hits[0] + WINDOW - now
            raise RateLimited(retry_after_seconds=math.ceil(wait.total_seconds()))
        hits.append(now)
