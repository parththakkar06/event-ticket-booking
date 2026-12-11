# ADR-0001: Layered monolith with repository protocols

- **Status:** Accepted, 11 Dec 2026
- **Covers:** D1

## Context

We need clear boundaries that are easy to test, refactor and explain line by line, for a small app built in about 2.5 days.

## Options

1. **Routers → services → repository Protocols → Mongo** (chosen)
2. Routers call Mongo directly, rules in helpers
3. Full hexagonal / DDD with entities, mappers, unit of work and ports everywhere

## Decision

One deployable FastAPI app with four layers: `api`, `services`, `domain`, `infrastructure`. Services depend on Protocols declared in `domain/ports.py`; infrastructure implements them; the composition root wires them.

## Consequences

- Business rules read as plain Python, with no Mongo types.
- One extra file of Protocols; no generic repository base class, no mapper layer.
- Swapping the database is possible but not a goal; the seam exists for clarity and tests.
