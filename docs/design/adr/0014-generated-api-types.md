# ADR-0014: TypeScript API types generated from OpenAPI

- **Status:** Accepted, 11 Dec 2026
- **Covers:** D13, X9

## Context

Hand-written frontend types drift from the backend silently.

## Options

1. **Generate `schema.d.ts` with `openapi-typescript`, commit it, CI fails on drift** (chosen)
2. Hand-written types

## Decision

A script regenerates types from the API's `/openapi.json`. CI regenerates from the backend job's artifact and runs `git diff --exit-code`.

## Consequences

- Contract changes surface as type errors in the frontend.
- One script and one CI step. The drift check is first on the cut list.
