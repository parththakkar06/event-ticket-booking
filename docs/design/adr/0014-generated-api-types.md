# ADR-0014: TypeScript API types generated from OpenAPI

- **Status:** Accepted, 11 Dec 2026. Amended 13 Dec 2026: the CI drift check was cut
- **Covers:** D13, X9

## Context

Hand-written frontend types drift from the backend silently.

## Options

1. **Generate `schema.d.ts` with `openapi-typescript`, commit it, CI fails on drift** (chosen; the CI part was cut)
2. Hand-written types

## Decision

A script regenerates types from the API's `/openapi.json`. After an API change, run `npm run generate:api` and commit the result.

The plan was for CI to regenerate them too and fail on a difference. That check was not built: it was second on the cut list ([01 §4](../01-requirements.md#4-polish-cut-order)), and the time went to deployment.

The error envelope is the exception: `ApiError` and its codes are written by hand from [04 §2](../04-api-contract.md#2-error-codes). FastAPI's schema describes 422 in its own default shape, not our envelope, and lists no other error responses.

## Consequences

- Contract changes surface as type errors in the frontend, once the types are regenerated.
- If someone changes the API and forgets to regenerate, CI still passes. Only review catches it.
