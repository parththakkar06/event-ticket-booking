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
        self._forget_old_hits(now)
        hits = self._hits[key]
        if len(hits) >= limit:
            wait = hits[0] + WINDOW - now
            raise RateLimited(retry_after_seconds=math.ceil(wait.total_seconds()))
        hits.append(now)

    def reset(self) -> None:
        """Forget every hit, so tests don't affect each other."""
        self._hits.clear()

    def _forget_old_hits(self, now: datetime) -> None:
        # Every key, not only the one being hit: an address that never returns would
        # otherwise stay in memory. Only the last minute's addresses are ever here.
        for key, hits in list(self._hits.items()):
            while hits and hits[0] + WINDOW <= now:
                hits.popleft()
            if not hits:
                del self._hits[key]
