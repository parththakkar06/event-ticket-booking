# ADR-0022: Seats change only through atomic increments

- **Status:** Accepted, 11 Dec 2026
- **Covers:** A8

## Context

An admin setting an absolute seat count while bookings happen would overwrite sales (lost update).

## Options

1. **`PUT` cannot change seats; only `$inc` from book, cancel and add-seats** (chosen)
2. Allow setting capacity with a conditional decrease

## Decision

`seats_available` is set on create, then changed only by `$inc`. `PUT` rejects the field (422).

## Consequences

- No lost updates; increments commute.
- Admins can't reduce capacity (not required).
