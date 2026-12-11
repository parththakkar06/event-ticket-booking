# ADR-0009: Own in-memory sliding-window rate limiter

- **Status:** Accepted, 11 Dec 2026
- **Covers:** D8, R46

## Context

Login and register need rate limiting. The app runs as a single Render instance.

## Options

1. **Small in-memory sliding-window limiter behind a `RateLimiter` port** (chosen)
2. `slowapi`
3. Mongo-backed counters with a TTL index

## Decision

A `deque` of timestamps per (client IP, route), using the injected clock. Login 5/60 s, register 3/60 s; 429 `RATE_LIMITED` with `Retry-After`. Injectable and resettable; tests reset it before each test. The client IP is the rightmost `X-Forwarded-For` entry when `TRUST_PROXY_HEADERS=true`.

## Consequences

- About 30 lines, test-driven with a fake clock.
- Per-process; resets on deploy; doesn't work across instances. Acceptable for one instance.
- Correct client IP depends on Render appending to `X-Forwarded-For`; verified post-deploy ([06 §5](../06-security.md#5-rate-limiting)).
