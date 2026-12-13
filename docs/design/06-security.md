# 06 · Security

Scope: a small public demo with real passwords. We protect credentials, enforce
authorisation on the server, and stop the obvious abuse. We don't build an IAM system.

## 1. Passwords (A5, A24)

| Aspect | Decision |
|---|---|
| Algorithm | Argon2id via `pwdlib` (`PasswordHash.recommended()`), which wraps `argon2-cffi` with its recommended parameters ([ADR-0008](adr/0008-argon2-via-pwdlib.md)) |
| Policy | 8–128 characters, any characters. No composition rules (NIST SP 800-63B). The upper bound stops hashing huge inputs |
| Storage | `password_hash` only; never logged, never returned |
| Unknown email at login | Verify the password against a fixed dummy hash anyway, so response time doesn't reveal whether the email exists |
| Error | One response for wrong email and wrong password: 401 `INVALID_CREDENTIALS` |
| Tests | Integration tests use the real hasher (it's fast enough for a few hundred hashes); a `PasswordHasher` protocol allows a cheap one if the suite slows down |

## 2. Tokens (R5, R45, A23)

| Aspect | Decision |
|---|---|
| Format | JWT, HS256, signed with `JWT_SECRET` (≥ 32 random bytes, from the environment) via `PyJWT` |
| Claims | `sub` (user id), `iat`, `exp`. **No role, no email** ([ADR-0007](adr/0007-jwt-carries-only-user-id.md)) |
| Expiry | 60 minutes; 30 s leeway for clock skew. No refresh tokens. Checked against the injected `Clock`: `JwtTokenService` sets `iat` and `exp` from `clock.now()` and rejects a token once `now >= exp + 30 s` |
| Decode | `jwt.decode(token, secret, algorithms=["HS256"], options={"require": ["exp", "iat", "sub"], "verify_exp": False, "verify_iat": False})`, then the clock-based expiry check. The algorithm list is fixed, so `alg: none` and key-confusion tricks fail. PyJWT's own time checks are off because they read the system clock, so a test advancing the injected clock (T029) could never expire a token, and a frozen clock ahead of real time would make fresh tokens look issued in the future |
| Per request | `get_current_user` decodes, then loads the user by `sub`. Missing user → 401. `require_admin` checks the **database** role → 403 |
| Effect | Promoting or demoting an admin takes effect on the next request. Deleting a user revokes their token immediately |
| Revocation | Not supported beyond deleting the user; tokens otherwise live until `exp`. Acceptable at 60 minutes |
| Client storage | `localStorage`, sent as `Authorization: Bearer` ([ADR-0006](adr/0006-jwt-bearer-in-local-storage.md)) |
| On 401 | The SPA clears the token and redirects to `/login?next=<path>` |

### Why `localStorage` is acceptable here

The risk is XSS: injected script could read the token. Mitigations:

1. React escapes all rendered text; the codebase bans `dangerouslySetInnerHTML` (ESLint rule).
2. A strict CSP (below) blocks inline and third-party scripts.
3. Tokens expire in 60 minutes and carry no role.
4. No third-party scripts (no analytics, no CDNs at runtime).

The production upgrade is an httpOnly `SameSite=Lax` cookie behind a Vercel rewrite that
makes the API same-origin, plus CSRF protection. It's recorded in ADR-0006, not built.

## 3. Browser-facing headers

### CORS (API)

| Setting | Value |
|---|---|
| `allow_origins` | Exact list from `CORS_ORIGINS`: the Vercel URL in production, `http://localhost:5173` locally. No wildcards |
| `allow_credentials` | `false` (no cookies) |
| `allow_methods` | `GET, POST, PUT, DELETE` |
| `allow_headers` | `Authorization, Content-Type, Idempotency-Key` |
| `expose_headers` | `X-Request-ID, Retry-After` |

CORS is not authentication; every protected endpoint still checks the token.

### SPA headers (X7, `vercel.json`)

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self';
  img-src 'self' data:; font-src 'self'; connect-src 'self' https://<api>.onrender.com;
  frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

Vite's production build emits only external script and style files, so no
`'unsafe-inline'` is needed. Zod's `new Function` speed-up is switched off (`jitless`), so
`'unsafe-eval'` isn't needed either. Fonts are self-hosted. Verified on deploy ([08 §7](08-deployment.md#7-post-deploy-checklist)).

### API headers

The API returns JSON only. FastAPI's `/docs` page loads Swagger UI from a CDN; it stays
enabled (useful for reviewers) and has no access to SPA storage, since it's on another origin.

## 4. Secrets and configuration

| Secret | Where it lives | Never |
|---|---|---|
| `MONGODB_URI` (includes DB user password) | Render environment; local `.env` | Committed, logged, sent to the SPA |
| `JWT_SECRET` | Render environment; local `.env` | Same |
| Admin password | Typed by you when running `create_admin` | Stored in env or code |

- `.env` and `.env.*` are git-ignored; `.env.example` lists every variable with dummy values.
- `Settings` refuses to start if `JWT_SECRET` is shorter than 32 bytes or required values are missing.
- Generate secrets with `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
- Atlas: a dedicated database user with `readWrite` on `event_booking` only. TLS is
  enforced by Atlas.
- **Atlas network access must be `0.0.0.0/0`**, because Render's free tier has no static
  outbound IPs. Access is then protected only by the database user's credentials over
  TLS, so that password must be long and random. Paid Render plans with static IPs would
  allow a tight allow-list. Recorded as a risk.
- Vite only exposes variables prefixed `VITE_`; the SPA's only one is `VITE_API_BASE_URL`, which is public.

## 5. Rate limiting

Covers R46 and D8.

| Aspect | Decision |
|---|---|
| Endpoints | `POST /api/auth/login`: 5 per 60 s · `POST /api/auth/register`: 3 per 60 s |
| Key | Client IP + route |
| Algorithm | Sliding window log in memory (`deque` of timestamps per key), using the injected `Clock` |
| Response | 429 `RATE_LIMITED`, `Retry-After: <seconds until the oldest hit leaves the window>` |
| Wiring | A `RateLimiter` port provided through a FastAPI dependency. The app holds one instance in `app.state` |
| Tests | The integration fixture **resets** the limiter before each test (`limiter.reset()`), so ordinary tests never see 429. **T033** deliberately exceeds the login limit and asserts 429 and `Retry-After`. Unit test **T013** covers the window maths with a fake clock |
| Memory | Old timestamps are dropped on each check; empty keys are removed |

### Client IP behind Render's proxy, and the spoofing risk

On Render a public request passes through Cloudflare and then Render's load balancers, so
the TCP peer (`request.client.host`) is a proxy, not the visitor.

| Candidate | Why, or why not |
|---|---|
| First `X-Forwarded-For` entry | No. [Render's DDoS article](https://render.com/articles/how-render-handles-ddos-attacks) uses it, but the client can pre-fill that list, so `X-Forwarded-For: 1.2.3.4` would buy a fresh limit on every request |
| Last `X-Forwarded-For` entry | No. This was our first design. The check after the first deploy (13 Dec 2026) showed that it is one of Render's own load balancers (`10.x.x.x`), so strangers shared a limit, and 10 logins got through instead of 5 |
| **`CF-Connecting-IP`** | **Yes.** Cloudflare sets it to the address that connected to it, and [Render's PocketBase article](https://render.com/articles/host-pocketbase-on-render) recommends it for public requests. A client can't send its own: Cloudflare answers 403 (error 1000), which we confirmed on the live API |

Decision, with `TRUST_PROXY_HEADERS=true` (production):

- The key is `CF-Connecting-IP`, whatever `X-Forwarded-For` says.
- If that header is missing, the key falls back to the last `X-Forwarded-For` entry, then to
  `request.client.host`.

With `TRUST_PROXY_HEADERS=false` (local, CI) both headers are ignored and the key is
`request.client.host`. We do **not** use uvicorn's proxy-header rewriting for the key.

A rejection logs which source the key came from (`cf-connecting-ip` or `fallback`) and the
first 16 hex digits of the address's SHA-256, never a header's value. That is enough to
recognise a known address ([08 §7](08-deployment.md#7-post-deploy-checklist)). It only keeps
addresses out of plain sight: there are few enough IPv4 addresses to try them all.

- **Residual risk:** this depends on Render staying behind Cloudflare. If the header
  disappeared, everyone would share a few limits again, and the log would say `fallback`.
  Requests over Render's private network skip Cloudflare and could forge the header, but
  only our own services are on that network.
- Other limits: per-process and reset on restart; an attacker with many IPs isn't
  stopped. Argon2's cost still slows each guess.

## 6. Input handling and injection

| Threat | Control |
|---|---|
| NoSQL operator injection (`{"$ne": ""}`, `name[$ne]=x`) | Every input is a typed Pydantic field (`str`, `int`, enum, datetime). Dicts never reach a Mongo filter. Repositories build filters from typed values only |
| Regex injection / ReDoS in search | `re.escape()` on name and venue; 100-char cap; case-insensitive option set by us |
| Mass assignment (`role`, `seats_available` on PUT, `status`) | `extra="forbid"` on every request model; separate create and update models |
| Malformed ObjectIds | Parsed in the router; invalid → the resource's 404 |
| Huge payloads | String length caps; integer bounds; Render's proxy caps body size |
| Error leakage | `UnexpectedErrorMiddleware` returns `INTERNAL_ERROR` with no stack trace; details logged |
| Log leakage | Never log passwords, tokens or `Authorization` headers; log user ids, not emails |

## 7. Authorisation matrix

| Endpoint | public | user | admin | Extra rule |
|---|---|---|---|---|
| register, login, health | ✔ | ✔ | ✔ | rate limit on register and login |
| me, events list, search, get by id | | ✔ | ✔ | |
| book | | ✔ | ✔ | |
| bookings/me | | ✔ | ✔ | own bookings only (filter by `user_id`) |
| cancel | | ✔ | ✔ | owner only (403 otherwise), admins included |
| create, update, delete, add-seats | | | ✔ | role read from DB |

## 8. Known gaps (accepted)

- `EMAIL_ALREADY_REGISTERED` allows account enumeration; rate limiting slows probing.
- No email verification or password reset.
- No account lockout (rate limiting only).
- No audit log of admin actions beyond application logs.
- Dependency vulnerability scanning isn't in CI (could add `pip-audit` and `npm audit` later).

---

## Questions a reviewer might ask

1. **Why put the token in `localStorage` if XSS can read it?**
   Cookies across Vercel and Render are cross-site, which means `SameSite=None` and
   CSRF handling, or a proxy that might time out on Render's cold start. With CSP, React
   escaping, no third-party scripts and 60-minute tokens, the residual risk is small for
   a demo. ADR-0006 records the cookie design as the production path.
2. **Why read the role from the database on every request?**
   So a demotion works immediately and a stolen token can't claim admin. We load the
   user on each request anyway, to reject tokens for deleted users, so the role costs
   nothing extra.
3. **How do you stop someone bypassing the rate limit with `X-Forwarded-For`?**
   We don't use it. The key is `CF-Connecting-IP`, which Cloudflare sets and clients can't:
   a request that brings its own gets a 403. Our first design took the last
   `X-Forwarded-For` entry; the post-deploy check showed that was Render's own load
   balancer, so we changed it.
4. **Why Argon2 and not bcrypt?**
   Argon2id is memory-hard (resists GPU cracking), it's the OWASP first choice, and it
   doesn't silently truncate at 72 bytes like bcrypt.
5. **How do you prevent NoSQL injection?**
   Nothing from the request reaches a filter except typed values. A query string like
   `name[$ne]=` arrives as the literal string `name[$ne]`, which isn't even a known
   parameter. Search text is regex-escaped.
