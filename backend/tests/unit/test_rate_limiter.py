"""T013: the sliding window, with a clock the test moves."""

from datetime import timedelta

import pytest

from app.domain.errors import RateLimited
from app.infrastructure.rate_limiter import SlidingWindowRateLimiter
from tests.clock import FrozenClock


def test_rejects_the_hit_after_the_limit_and_says_how_long_to_wait() -> None:
    clock = FrozenClock()
    limiter = SlidingWindowRateLimiter()
    limiter.hit("login:1.1.1.1", limit=2, now=clock.now())
    clock.advance(timedelta(seconds=20))
    limiter.hit("login:1.1.1.1", limit=2, now=clock.now())
    clock.advance(timedelta(seconds=5.5))

    with pytest.raises(RateLimited) as rejected:
        limiter.hit("login:1.1.1.1", limit=2, now=clock.now())

    # The oldest hit leaves the window at 60 s and it is now 25.5 s: 34.5, rounded up.
    assert rejected.value.retry_after_seconds == 35
