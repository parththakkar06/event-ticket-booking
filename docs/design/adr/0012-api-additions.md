# ADR-0012: Three endpoints beyond the PDF

- **Status:** Accepted, 11 Dec 2026
- **Covers:** D11, X10

## Context

R45 removes the role from the token; Render needs a health check; the admin edit page must load after a refresh.

## Options

1. **Add `GET /api/auth/me`, `GET /api/health`, `GET /api/events/:id`** (chosen)
2. Add only `/me` and `/health`; load the edit form from the cached list

## Decision

Add all three, labelled "Addition" in the API contract. PDF paths stay unchanged.

## Consequences

- Deep links and refreshes work.
- Three more endpoints to test (T001, T032, T065).
