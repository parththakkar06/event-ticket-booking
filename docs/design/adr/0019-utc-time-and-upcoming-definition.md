# ADR-0019: UTC everywhere; upcoming means starts_at > now

- **Status:** Accepted, 11 Dec 2026
- **Covers:** A13, A14, A15

## Context

Rules depend on time (upcoming, can book, can cancel), and users may be in any timezone.

## Options

1. **Store UTC; require offsets on input; injected clock; upcoming = `starts_at > now`** (chosen)
2. Store a venue timezone too

## Decision

Naive datetimes are rejected (422). Responses are UTC with `Z`; the UI shows browser-local time with a zone label. List and search return upcoming events only. All rules use one injected `Clock`.

## Consequences

- Deterministic tests; no server-timezone bugs.
- A user abroad sees event times in their own zone.
- Past events aren't browsable; their bookings remain visible through snapshots.
