# ADR-0023: Optional Idempotency-Key on booking

- **Status:** Accepted, 11 Dec 2026
- **Covers:** A19, X5

## Context

Double-clicks and network retries can create duplicate bookings.

## Options

1. UI guard only
2. **UI guard plus an optional `Idempotency-Key` header** (chosen)
3. Nothing

## Decision

If the header is present, a partial unique index on `(user_id, idempotency_key)` makes a retry return the original booking (200); a different request with the same key gets 409 `IDEMPOTENCY_KEY_REUSED`. Without the header, booking behaves normally.

The key is looked up twice: before booking, and again when no seats could be reserved. The second lookup covers two copies of one request racing for the last seats, where the loser finds no seats because its twin took them ([05 §5](../05-concurrency.md#5-idempotent-booking-x5)). *Added 12 Dec 2026, after a test of that race returned `INSUFFICIENT_SEATS`.*

## Consequences

- Retries after a lost response don't double-book.
- Clients that don't send the key are unaffected.
- A refused booking that carries a key costs one extra indexed read.
- Second on the cut list; the UI's pending state still blocks double-clicks.
