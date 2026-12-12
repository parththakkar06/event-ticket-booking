from datetime import datetime


class SlidingWindowRateLimiter:
    """Counts hits per key in this process's memory (ADR-0009)."""

    def hit(self, key: str, limit: int, now: datetime) -> None:
        """Record one attempt for `key`. Raises RateLimited once `limit` is used up."""
