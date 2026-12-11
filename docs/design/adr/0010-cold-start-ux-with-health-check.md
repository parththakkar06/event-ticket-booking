# ADR-0010: Cold-start UX backed by a health check

- **Status:** Accepted, 11 Dec 2026
- **Covers:** D9, A26, X6

## Context

Render's free tier sleeps; the first request can take about 50 seconds.

## Options

1. **SPA calls `GET /api/health` on load and shows a waking banner after 2 s** (chosen)
2. The same plus an external pinger keeping the service warm

## Decision

Add `GET /api/health` (pings Mongo). The SPA shows "Waking up the server" while it waits, retrying with backoff.

## Consequences

- Reviewers see a clear state instead of a broken page.
- The health endpoint doubles as Render's health check.
- A pinger can still be used during the review window without changing the design.
