# ADR-0024: Offset pagination with a page envelope

- **Status:** Accepted, 11 Dec 2026
- **Covers:** A22, X2

## Context

Lists can grow; the spec shows no paging.

## Options

1. **`limit` (≤ 50) / `offset` with `{items, total, limit, offset}`** (chosen)
2. Cursor pagination
3. No pagination

## Decision

Apply to `GET /api/events`, `/search` and `/bookings/me`.

## Consequences

- Simple to implement, test and render as page numbers.
- Responses are an envelope rather than a bare array (documented as an addition).
- Deep offsets are slower and pages can shift under concurrent inserts; acceptable at this scale.
