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


def test_a_hit_is_allowed_again_once_the_oldest_leaves_the_window() -> None:
    clock = FrozenClock()
    limiter = SlidingWindowRateLimiter()
    limiter.hit("login:1.1.1.1", limit=2, now=clock.now())
    clock.advance(timedelta(seconds=20))
    limiter.hit("login:1.1.1.1", limit=2, now=clock.now())

    clock.advance(timedelta(seconds=40))
    limiter.hit("login:1.1.1.1", limit=2, now=clock.now())  # the first hit has just left

    # Only one place was freed: the hit at 20 s still counts.
    with pytest.raises(RateLimited) as rejected:
        limiter.hit("login:1.1.1.1", limit=2, now=clock.now())
    assert rejected.value.retry_after_seconds == 20


def test_keys_that_never_come_back_are_forgotten() -> None:
    clock = FrozenClock()
    limiter = SlidingWindowRateLimiter()
    for n in range(100):
        limiter.hit(f"login:10.0.0.{n}", limit=5, now=clock.now())

    clock.advance(timedelta(seconds=60))
    limiter.hit("login:1.1.1.1", limit=5, now=clock.now())

    assert limiter.tracked_keys == 1


def test_reset_forgets_everything() -> None:
    clock = FrozenClock()
    limiter = SlidingWindowRateLimiter()
    limiter.hit("login:1.1.1.1", limit=1, now=clock.now())

    limiter.reset()

    limiter.hit("login:1.1.1.1", limit=1, now=clock.now())
