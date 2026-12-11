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

Expiry is checked against the injected `Clock`, not the system time: `JwtTokenService` sets `iat` and `exp` from `clock.now()` and rejects a token once `now >= exp + 30 s`. PyJWT still verifies the signature, the fixed `HS256` algorithm list and the required claims, with its own `exp` and `iat` checks turned off ([06 §2](../06-security.md#2-tokens-r5-r45-a23)).

## Consequences

- Promotion and demotion take effect on the next request; deleting a user revokes their token.
- One indexed read per request, which we'd do anyway to reject deleted users.
- Tests expire tokens by advancing the clock, never by sleeping (T015, T029).
- Users are logged out after 60 minutes; the SPA redirects to login and returns them to where they were.
- The SPA needs `GET /api/auth/me` to learn the role ([ADR-0012](0012-api-additions.md)).
