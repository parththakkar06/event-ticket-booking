# ADR-0004: Conditional atomic updates inside transactions

- **Status:** Accepted, 11 Dec 2026
- **Covers:** D4, X1, R43

## Context

Concurrent bookings must not oversell; concurrent cancels must return seats once.

## Options

1. **Conditional `find_one_and_update` / `update_one` with the rule in the filter, inside a transaction** (chosen)
2. Optimistic concurrency with a version field and retries
3. Read, check in Python, write, relying on transaction write conflicts

## Decision

Book: `{seats_available: {$gte: n}, starts_at: {$gt: now}}` with `$inc: -n`. Cancel: `{status: "confirmed", user_id}` → `cancelled`, then `$inc: +n` on the event only if `starts_at > now`. A non-match triggers one follow-up read to choose the error code.

## Consequences

- The database enforces the rule in one step; no locks, no retry loops in our code.
- Error classification needs a second read on the failure path only.
- Delete-vs-book safety depends on booking writing the event document (tested by T143).
