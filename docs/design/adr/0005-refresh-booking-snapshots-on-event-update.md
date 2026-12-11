# ADR-0005: Refresh booking snapshots when an event is updated

- **Status:** Accepted, 11 Dec 2026
- **Covers:** D5, A6

## Context

Bookings carry an event snapshot so they stay readable after the event is deleted. An admin can change the event's name, venue or start time later.

## Options

1. **Event `PUT` also updates every booking's snapshot in the same transaction** (chosen)
2. Keep the snapshot as booked and `$lookup` the live event when listing
3. No snapshot; always `$lookup`

## Decision

`PUT` runs `update_many({event_id}, {$set: {event: snapshot}})` in its transaction. Prices are never touched. Rules (cancel window) always read the live event, never the snapshot.

## Consequences

- `bookings/me` is one indexed query and always current.
- Editing an event writes to all its bookings (negligible at this scale).
- Cancelled bookings of deleted events keep their last snapshot.
