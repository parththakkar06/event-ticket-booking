# ADR-0007: JWT carries only the user id; role read from the database; no refresh tokens

- **Status:** Accepted, 11 Dec 2026
- **Covers:** R45

## Context

Admin rights must be revocable, and the token must not grant more than the database says.

## Options

1. **`sub` only; load the user and role on every request; 60-minute expiry; no refresh** (chosen)
2. Role in the token; trust it until expiry
3. Short access token plus refresh tokens with rotation

## Decision

Claims: `sub`, `iat`, `exp`. `get_current_user` loads the user by id on every request (401 if gone); `require_admin` checks the stored role. No refresh tokens.

## Consequences

- Promotion and demotion take effect on the next request; deleting a user revokes their token.
- One indexed read per request, which we'd do anyway to reject deleted users.
- Users are logged out after 60 minutes; the SPA redirects to login and returns them to where they were.
- The SPA needs `GET /api/auth/me` to learn the role ([ADR-0012](0012-api-additions.md)).
