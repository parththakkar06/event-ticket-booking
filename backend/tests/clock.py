from datetime import UTC, datetime, timedelta


class FrozenClock:
    """Test clock: time stands still until a test moves it."""

    def __init__(self, at: datetime = datetime(2026, 12, 11, 10, 0, tzinfo=UTC)) -> None:
        self._now = at

    def now(self) -> datetime:
        return self._now

    def advance(self, delta: timedelta) -> None:
        self._now += delta
