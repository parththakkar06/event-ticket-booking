# ADR-0017: Minimal MongoDB $jsonSchema validators

- **Status:** Accepted, 11 Dec 2026; **not built**, cut for time on 12 Dec 2026 ([01 §4](../01-requirements.md#4-polish-cut-order))
- **Covers:** D16, X8

## Context

Overselling is the one failure this kata cares about most. Application code could have a bug.

## Options

1. **Pydantic at the boundary plus minimal collection validators** (chosen)
2. Pydantic only

## Decision

Validators enforce `seats_available ≥ 0`, non-negative prices, `tickets ≥ 1`, and the status, role and category enums. Lengths and formats stay in Pydantic.

## Consequences

- A buggy `$inc` fails instead of overselling.
- Validator errors surface as 500s (they mean a bug), not user-facing messages.
- On the cut list, because the conditional update already gives the main guarantee. It was cut, so a bug that skipped that update's filter would not be caught by the database.
