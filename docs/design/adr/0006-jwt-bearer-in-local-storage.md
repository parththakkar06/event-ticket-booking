# ADR-0006: Bearer JWT stored in localStorage

- **Status:** Accepted, 11 Dec 2026
- **Covers:** D6, A23

## Context

The SPA (Vercel) and API (Render) are on different sites. The token has to be stored somewhere.

## Options

1. **`localStorage` + `Authorization: Bearer`, 60-minute expiry, strict CSP** (chosen)
2. In-memory only (logged out on every refresh)
3. httpOnly cookie via a Vercel rewrite making the API same-origin, plus CSRF protection

## Decision

Store the token in `localStorage` and send it as a Bearer header. Mitigate XSS with React escaping, a ban on `dangerouslySetInnerHTML`, a strict CSP, no third-party scripts and 60-minute tokens.

## Consequences

- Simple; matches the spec's token-based auth; works in Swagger and tests; no CSRF surface.
- An XSS bug could read the token. Accepted for a demo with the mitigations above.
- **Production path:** httpOnly `SameSite=Lax` cookie behind a same-origin rewrite, with CSRF checks. Not built because of CSRF work, cookie handling in tests, and the risk of Vercel's proxy timing out on Render's cold start.
