# ADR-0021: Block deleting an event that has confirmed bookings

- **Status:** Accepted, 11 Dec 2026
- **Covers:** A6

## Context

Deleting an event with sold tickets would orphan or destroy users' bookings.

## Options

1. Cascade delete
2. **409 `EVENT_HAS_BOOKINGS` when confirmed bookings exist** (chosen)
3. Soft-cancel the event and its bookings

## Decision

Delete runs in a transaction: if any confirmed booking exists, 409; otherwise delete. Bookings keep a snapshot, so cancelled ones stay readable.

## Consequences

- No silent data loss; the admin is told why.
- Admins can't remove an event with live bookings; a real product would add event cancellation.
- Safe against concurrent bookings because both write the event document ([05 §6](../05-concurrency.md#6-delete-and-update-vs-book)).
