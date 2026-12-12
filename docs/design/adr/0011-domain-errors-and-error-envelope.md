# ADR-0011: Domain errors with stable codes and one error envelope

- **Status:** Accepted, 11 Dec 2026
- **Covers:** D10, A17

## Context

Clients and tests need machine-readable errors; the domain shouldn't know HTTP.

## Options

1. **Domain exceptions carry a code; one table in the API layer maps code → status** (chosen)
2. Services return Result types
3. Services raise `HTTPException`

## Decision

Every error response is `{ "error": { "code", "message", "details"? } }`. `details` (field, message) appears only on `VALIDATION_ERROR`. Global handlers cover domain errors, validation errors and unknown routes. Unexpected exceptions (500 without internals) are caught by one middleware inside the CORS middleware, so the browser lets the SPA read the response.

## Consequences

- One place decides each code's status, tested once.
- Codes are part of the API contract and can't be renamed casually.
- Forms can show per-field errors from `details`.
