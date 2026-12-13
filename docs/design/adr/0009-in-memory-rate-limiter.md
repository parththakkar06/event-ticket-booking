# ADR-0009: Own in-memory sliding-window rate limiter

- **Status:** Accepted, 11 Dec 2026; amended 13 Dec 2026 (client IP source)
- **Covers:** D8, R46

## Context

Login and register need rate limiting. The app runs as a single Render instance.

## Options

1. **Small in-memory sliding-window limiter behind a `RateLimiter` port** (chosen)
2. `slowapi`
3. Mongo-backed counters with a TTL index

## Decision

A `deque` of timestamps per (client IP, route), using the injected clock. Login 5/60 s, register 3/60 s; 429 `RATE_LIMITED` with `Retry-After`. Injectable and resettable; tests reset it before each test. The client IP is Cloudflare's `CF-Connecting-IP` when `TRUST_PROXY_HEADERS=true`.

**Amended 13 Dec 2026.** The client IP was first the last `X-Forwarded-For` entry. The
post-deploy check failed: on Render that entry is an internal load balancer, so visitors
shared limits. Render recommends [`CF-Connecting-IP`](https://render.com/articles/host-pocketbase-on-render),
and Cloudflare refuses a request that brings its own. Render's
[other example](https://render.com/articles/how-render-handles-ddos-attacks), the first
`X-Forwarded-For` entry, can be forged.

## Consequences

- About 30 lines, test-driven with a fake clock.
- Per-process; resets on deploy; doesn't work across instances. Acceptable for one instance.
- Correct client IP depends on Render staying behind Cloudflare. Without the header the limiter falls back to a shared proxy address and logs that it did; verified post-deploy ([06 §5](../06-security.md#5-rate-limiting)).
