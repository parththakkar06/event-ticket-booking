# 01 · Requirements and decisions

Source: *TDD Kata: Event Ticket Booking System* (Incubyte assessment PDF, 4 pages).
Due: **13 Dec 2026, 22:00 IST**.

Every item carries a stable ID. IDs never get renumbered; the API contract
([04](04-api-contract.md)), the UI design ([02 §6](02-architecture.md#6-frontend-design))
and the test plan ([07](07-test-plan.md)) refer to them.

**Scope labels**

- **CORE**: the PDF requires it.
- **POLISH**: we added it. POLISH items carry a **cut rank** (1 = drop first) or **keep**
  (load-bearing, never cut). See [§4](#4-polish-cut-order).

---

## 1. Requirements checklist

### Backend platform
| ID | Requirement | Scope |
|---|---|---|
| R1 | RESTful backend in an allowed stack (Python + FastAPI) | CORE |
| R2 | Persistent database, not in-memory (MongoDB Atlas) | CORE |

### Authentication
| ID | Requirement | Scope |
|---|---|---|
| R3 | `POST /api/auth/register`: users can register | CORE |
| R4 | `POST /api/auth/login`: users can log in and receive a token | CORE |
| R5 | Token-based auth (JWT) protects the endpoints marked "Protected" | CORE |

### Events
| ID | Requirement | Scope |
|---|---|---|
| R6 | `POST /api/events`: create an event (admin only) | CORE |
| R7 | `GET /api/events`: list all upcoming events (protected) | CORE |
| R8 | `GET /api/events/search`: search by name, venue, category, date range, price range (protected) | CORE |
| R9 | `PUT /api/events/:id`: update an event (admin only) | CORE |
| R10 | `DELETE /api/events/:id`: delete an event (admin only) | CORE |
| R11 | An event has a unique ID, event code, name, venue, category, date and time, ticket price, seats available | CORE |
| R12 | Event code is unique; create **or update** with a taken code is rejected with a clear error | CORE |

### Bookings
| ID | Requirement | Scope |
|---|---|---|
| R13 | `POST /api/events/:id/book` with `{ "tickets": n }` decreases seats available by n | CORE |
| R14 | Tickets: whole number, ≥ 1, ≤ seats available; invalid requests rejected with a clear error and **seats unchanged** | CORE |
| R15 | An event whose date and time have passed cannot be booked | CORE |
| R16 | A booking stores user, event, tickets, total price (price **at booking time** × tickets), booked-at, status (`confirmed` \| `cancelled`) | CORE |
| R17 | `POST /api/events/:id/add-seats` with `{ "seats": n }` (admin only) | CORE |
| R18 | `GET /api/bookings/me`: the logged-in user's bookings | CORE |
| R19 | `POST /api/bookings/:id/cancel`: only the user who made the booking | CORE |
| R20 | Cancel only before the event starts | CORE |
| R21 | Cancelling marks the booking cancelled and returns its tickets to seats available | CORE |
| R22 | A booking cannot be cancelled twice | CORE |

### Frontend
| ID | Requirement | Scope |
|---|---|---|
| R23 | React SPA with HTML5, CSS3, Tailwind | CORE |
| R24 | Registration and login forms | CORE |
| R25 | Dashboard or homepage listing upcoming events | CORE |
| R26 | Search and filter events | CORE |
| R27 | "Book" button with ticket quantity; disabled when sold out or started | CORE |
| R28 | "My Bookings" page; "Cancel" only on cancellable bookings | CORE |
| R29 | Admin UI: add, update, delete events; add seats | CORE |
| R30 | Visually appealing, responsive, good UX | CORE |

### Process and deliverables
| ID | Requirement | Scope |
|---|---|---|
| R31 | TDD with a visible red-green-refactor history (especially backend), high meaningful coverage | CORE |
| R32 | Clean code, SOLID, clear naming, meaningful comments | CORE |
| R33 | Frequent, descriptive commits | CORE |
| R34 | AI co-author trailer on every AI-assisted commit (two empty lines, then trailer) | CORE |
| R35 | README: explanation, local setup (backend and frontend), screenshots, "My AI Usage" section | CORE |
| R36 | Test report | CORE |
| R37 | `prompts/` holds every AI session's raw, unedited export | CORE |
| R38 | Fresh repository; first commit dated after receipt | CORE |
| R39 | No plagiarism | CORE |
| R40 | Submit as a public GitHub repo or a git bundle | CORE |
| R41 | Deployed live app | CORE (optional in PDF) |

### Additions (decided in the design session)
| ID | Requirement | Scope | Cut |
|---|---|---|---|
| R42 | Booking and cancelling are each atomic across `events` and `bookings` (one MongoDB transaction); seats and bookings never disagree, even if a request fails halfway | POLISH | keep |
| R43 | Cancel uses a conditional update (`confirmed` → `cancelled`) so two concurrent cancels return seats once | POLISH | keep |
| R44 | Creating an event requires `starts_at` in the future (same as update) | POLISH | keep |
| R45 | JWT carries only the user id; role read from the DB on each request; short expiry; no refresh tokens | POLISH | keep |
| R46 | Rate-limit login and register | POLISH | 5 |
| X1 | No overselling under concurrent requests | POLISH | keep |
| X2 | Offset pagination on list, search and my bookings | POLISH | 6 |
| X3 | CI (GitHub Actions): lint, type-check, tests, build | POLISH | keep |
| X4 | Docker Compose for local development (Mongo replica set, API) | POLISH | keep |
| X5 | Optional `Idempotency-Key` header on booking | POLISH | 3 |
| X6 | "Waking up the server" UI state backed by `GET /api/health` | POLISH | keep |
| X7 | Content-Security-Policy and security headers on the SPA | POLISH | 7 |
| X8 | MongoDB `$jsonSchema` collection validators for core invariants | POLISH | 4 (cut) |
| X9 | TypeScript API types generated from OpenAPI, with a CI drift check | POLISH | 2 (drift check only, cut) |
| X10 | Added endpoints: `GET /api/auth/me`, `GET /api/health`, `GET /api/events/:id` | POLISH | keep |
| X11 | `X-Request-ID` on every response, and in log lines | POLISH | 1 (cut) |

---

## 2. Decisions on spec ambiguities (A1–A28)

| ID | Question | Decision |
|---|---|---|
| A1 | Who is admin, how created | `role` field (`user` \| `admin`). Register always creates `user` and never reads `role`. A CLI script `python -m app.scripts.create_admin` creates or promotes an admin by email. [ADR-0020](adr/0020-admin-bootstrap-cli.md) |
| A2 | Do event reads need login | Yes, as the spec marks them Protected. The SPA redirects logged-out users to `/login`. |
| A3 | Admin booking / cancelling others | Admins can book. Nobody cancels another user's booking. |
| A4 | Cancelling someone else's booking | **403** `NOT_BOOKING_OWNER` with a clear message. |
| A5 | Registration and login | `name`, `email`, `password`. Email trimmed and lowercased, unique. Password 8–128 chars. Login failure: one generic 401 `INVALID_CREDENTIALS`. Register returns 201 with a token. |
| A6 | Delete event with bookings | **409** `EVENT_HAS_BOOKINGS` if any confirmed booking exists. Bookings carry an event snapshot. [ADR-0021](adr/0021-block-delete-with-confirmed-bookings.md) |
| A7 | Edit event with bookings | Price change never alters existing bookings. `starts_at` must stay in the future. Started events are read-only (`PUT`, `add-seats` → 409 `EVENT_ALREADY_STARTED`). `PUT` replaces all editable fields. |
| A8 | Seat count changes during bookings | `PUT` cannot change seats. Seats change only by atomic `$inc` (book, cancel, add-seats). [ADR-0022](adr/0022-seats-change-only-by-atomic-increments.md) |
| A9 | Seat validation | Create and add-seats: integer 1–100 000. |
| A10 | Event code format | Trim, uppercase, `^[A-Z0-9-]{3,20}$`, unique index on the normalised value. |
| A11 | Category | Fixed enum: `concert`, `conference`, `sports`, `theatre`. |
| A12 | Money | Integer **paise**, INR only. Price ≥ 0 (free events allowed). [ADR-0018](adr/0018-money-as-integer-paise.md) |
| A13 | Timezones | Store UTC. API requires ISO-8601 with an offset (naive → 422). UI shows browser-local time with a zone label. [ADR-0019](adr/0019-utc-time-and-upcoming-definition.md) |
| A14 | "Upcoming" | `starts_at > now` (server clock, injected). Search is also upcoming-only. The UI re-checks the clock to disable Book. |
| A15 | "Before the event starts" | Strict `now < starts_at`, no cut-off window. |
| A16 | Sold out | `seats_available == 0`. Still listed, badge shown, Book disabled; booking → 409 `INSUFFICIENT_SEATS`. |
| A17 | Status codes and errors | 422 malformed input; 409 state conflicts; 404 unknown resource. One envelope `{ "error": { "code", "message", "details"? } }` with stable codes. [ADR-0011](adr/0011-domain-errors-and-error-envelope.md) |
| A18 | Multiple bookings, per-booking cap | Multiple bookings per user per event allowed. No cap beyond seats available. |
| A19 | Double-click / retry | UI disables the button while pending. **Optional** `Idempotency-Key` header; without it booking behaves normally. [ADR-0023](adr/0023-optional-idempotency-key.md) |
| A20 | `bookings/me` content | Confirmed and cancelled, newest first, each with event snapshot and computed `can_cancel`. |
| A21 | Search inputs and safety | Separate optional params ANDed; text trimmed, ≤ 100 chars, `re.escape`d, case-insensitive substring; all params typed; inverted ranges → 422. |
| A22 | Pagination | `limit` (default 20, max 50) and `offset`; response `{ items, total, limit, offset }`. [ADR-0024](adr/0024-offset-pagination.md) |
| A23 | JWT storage | Bearer token in `localStorage`, 60-minute expiry, CSP on the SPA. [ADR-0006](adr/0006-jwt-bearer-in-local-storage.md) |
| A24 | Password hashing | Argon2 through `pwdlib`. [ADR-0008](adr/0008-argon2-via-pwdlib.md) |
| A25 | Event images | None; category-based visuals. |
| A26 | Render cold start | "Waking up the server" UI state driven by `GET /api/health`. [ADR-0010](adr/0010-cold-start-ux-with-health-check.md) |
| A27 | Repository location | `~/Projects/event-ticket-booking`, private GitHub repo until submission. |
| A28 | Commit trailer | `Co-authored-by: Claude <noreply@anthropic.com>` after two empty lines; commits use `--cleanup=verbatim`. |

## 3. Design decisions (D1–D16)

| ID | Decision | ADR |
|---|---|---|
| D1 | Layered monolith: routers → services → repository protocols → Mongo | [0001](adr/0001-layered-monolith.md) |
| D2 | Services own the transaction through a `UnitOfWork` port | [0002](adr/0002-unit-of-work-owns-transactions.md) |
| D3 | Pure rules unit-tested; persistence tested through the API against a real replica set; no fake repositories | [0003](adr/0003-test-against-real-mongo.md) |
| D4 | Conditional atomic updates inside transactions | [0004](adr/0004-conditional-atomic-updates.md) |
| D5 | Event `PUT` refreshes booking snapshots in the same transaction | [0005](adr/0005-refresh-booking-snapshots-on-event-update.md) |
| D6 | Bearer JWT in `localStorage`, 60 min | [0006](adr/0006-jwt-bearer-in-local-storage.md), [0007](adr/0007-jwt-carries-only-user-id.md) |
| D7 | Argon2 via `pwdlib` behind a `PasswordHasher` protocol | [0008](adr/0008-argon2-via-pwdlib.md) |
| D8 | Own in-memory sliding-window rate limiter, injectable and resettable | [0009](adr/0009-in-memory-rate-limiter.md) |
| D9 | Cold-start UX via health check | [0010](adr/0010-cold-start-ux-with-health-check.md) |
| D10 | Domain exceptions with stable codes; one mapping table; envelope with optional `details` | [0011](adr/0011-domain-errors-and-error-envelope.md) |
| D11 | Added endpoints `/auth/me`, `/health`, `/events/:id` | [0012](adr/0012-api-additions.md) |
| D12 | TanStack Query, React Router, react-hook-form + zod | [0013](adr/0013-frontend-stack.md) |
| D13 | TS types generated from OpenAPI (CI drift check cut) | [0014](adr/0014-generated-api-types.md) |
| D14 | One Docker Compose file with a single-node replica set, used locally and in CI | [0015](adr/0015-compose-replica-set-everywhere.md) |
| D15 | Render deploys the same backend Dockerfile | [0016](adr/0016-render-deploys-dockerfile.md) |
| D16 | Minimal `$jsonSchema` validators | [0017](adr/0017-mongo-schema-validators.md) |

Part B defaults (accepted): monorepo `backend/` `frontend/` `docs/`; `uv`, `ruff`,
`mypy --strict`, `pytest` + `pytest-asyncio` + `httpx.AsyncClient`; Vite, TS strict,
ESLint, Prettier, Vitest; `pydantic-settings` failing fast; FastAPI `Depends` wired in one
place; injected `Clock`; `ensure_indexes()` at startup; ObjectId as string, malformed id →
the resource's 404 code; HS256 via `PyJWT`; stdout logs; GitHub
Actions with a test-report artifact.

---

## 4. POLISH cut order

If time runs short, cut from the top. Each cut is independent of the ones below it.

| Rank | Item | What remains if cut | Cost to build |
|---|---|---|---|
| 1 | X11 `X-Request-ID` (**cut**, 12 Dec 2026) | Logs without a per-request id; errors still logged with their stack trace | ~30 min |
| 2 | X9 drift check (CI step only, **cut**, 13 Dec 2026) | Types still generated; drift caught by review | ~15 min |
| 3 | X5 `Idempotency-Key` | UI pending-state guard still stops double-clicks | ~1.5 h (index, two paths, 4 tests) |
| 4 | X8 `$jsonSchema` validators (**cut**, 12 Dec 2026) | Conditional updates still prevent overselling | ~30 min |
| 5 | R46 rate limiting | Argon2 cost still slows brute force | ~1 h (limiter, wiring, tests) |
| 6 | X2 pagination | Fixed cap of 100 results, documented | ~1 h front and back |
| 7 | X7 CSP and headers | React escaping only | ~15 min |

**What was cut.** X11, X8 and the X9 drift check were not built, so the time went to booking
correctness, the UI and deployment. None of them changes what a user sees, and the conditional updates
([05](05-concurrency.md)) still prevent overselling on their own. X5, R46, X2 and X7 were built.

**Where this differs from your suggested order, and why**

- **CSP moved from 3rd to last.** It is about ten lines of `vercel.json`, and
  [ADR-0006](adr/0006-jwt-bearer-in-local-storage.md) leans on it to justify keeping the
  token in `localStorage`. Cutting it saves almost nothing and weakens a decision you
  must defend.
- **Validators before rate limiting.** The validators duplicate a guarantee the
  conditional update already gives. Rate limiting is the only control for R46,
  which you made a requirement.
- **Pagination added at rank 6.** It changes the response shape of core endpoints, so
  decide early. If cut, it must be cut before the frontend is built, not after.
- **X-Request-ID added at rank 1** (during the build). Useful for tracing logs, but
  nothing a user or reviewer sees depends on it.

**Never cut:** X1, R42, R43 (the correctness this kata is really testing); X4 (the tests
need a replica set); X3 (cheap, and it produces the R36 test report); R44, R45 (small,
and they close real holes); X6 and X10 (small, and `/me` is required by R45).

---

## 5. Traceability

Where each requirement is designed and tested. Process requirements (R31–R41) are
verified by the checklist in [07 §6](07-test-plan.md#6-process-and-delivery-checklist).

| ID | Designed in | Tests |
|---|---|---|
| R1 | 02 §2 | T001 |
| R2 | 03, 08 | T001, T002 |
| R3 | 04 `POST /api/auth/register`; UI `/register` | T020–T024, F03 |
| R4 | 04 `POST /api/auth/login`; UI `/login` | T025–T027, F02 |
| R5 | 04 auth section; 06 §2 | T015, T028–T032, F15 |
| R6 | 04 `POST /api/events`; UI `/admin/events/new` | T040–T042, T046 |
| R7 | 04 `GET /api/events`; UI `/` | T060–T062 |
| R8 | 04 `GET /api/events/search`; UI search panel | T016, T070–T079 |
| R9 | 04 `PUT /api/events/:id`; UI `/admin/events/:id/edit` | T048–T054 |
| R10 | 04 `DELETE /api/events/:id`; UI admin list | T055–T057 |
| R11 | 03 `events` | T011, T040, T045 |
| R12 | 04 `EVENT_CODE_TAKEN`; 03 unique index | T010, T043, T052 |
| R13 | 04 `POST /api/events/:id/book`; UI Book dialog | T090 |
| R14 | 04 book errors | T091–T095 |
| R15 | 04 `EVENT_ALREADY_STARTED` | T096 |
| R16 | 03 `bookings` | T012, T090, T097 |
| R17 | 04 `POST /api/events/:id/add-seats`; UI Add seats dialog | T058, T059 |
| R18 | 04 `GET /api/bookings/me`; UI `/bookings` | T110–T112 |
| R19 | 04 `NOT_BOOKING_OWNER` | T121, T122 |
| R20 | 04 cancel errors; 05 §4 | T014, T124 |
| R21 | 05 §4 | T120 |
| R22 | 04 `BOOKING_ALREADY_CANCELLED` | T123 |
| R23 | 02 §6 | F01 (build), CI |
| R24 | 02 §6 | F02, F03 |
| R25 | 02 §6 | F04 |
| R26 | 02 §6 | F05 |
| R27 | 02 §6 | F06–F08 |
| R28 | 02 §6 | F09, F10 |
| R29 | 02 §6 | F11–F13 |
| R30 | 02 §6 | 07 §6 manual review |
| R31–R41 | 07 §1, §6; 08 | 07 §6 checklist |
| R42 | 05 §2–4 | T098, T125, T140 |
| R43 | 05 §4 | T141 |
| R44 | 04 `POST /api/events`, `PUT /api/events/:id` | T044, T039 |
| R45 | 06 §2; ADR-0007 | T029–T031, F15 |
| R46 | 06 §5 | T013, T033 |
| X1 | 05 §3, §6 | T140, T142, T143 |
| X2 | 04 pagination | T063, T064, T111, F05 |
| X3 | 08 §6 | CI run |
| X4 | 08 §2 | T002 |
| X5 | 05 §5; 04 book | T099–T102 |
| X6 | 02 §6 | F14 |
| X7 | 06 §3 | 07 §6 header check |
| X8 | 03 §5 | T003 |
| X9 | 02 §6 | None: the drift check was cut |
| X10 | 04 | T001, T032, T065 |
| X11 | 02 §4 | T006 |

---

## 6. Risks and open items

| Risk | Impact | Mitigation |
|---|---|---|
| Render free tier sleeps; first request ~50 s | Reviewer's first impression | X6 waking state; optionally a pinger during review |
| Time: about 2.5 days for a full TDD build | Unfinished polish | Cut order in §4; backend core first |
| Atlas M0 needs `0.0.0.0/0` network access (Render free has no static IPs) | DB reachable from anywhere | Strong generated password, least-privilege DB user, TLS only ([06 §4](06-security.md#4-secrets-and-configuration)) |
| Rate limiter is per-process and resets on deploy | Weak limit if scaled out | Single instance; documented ([ADR-0009](adr/0009-in-memory-rate-limiter.md)) |
| Finding the client IP behind Render's proxies | Forged IPs bypass the rate limit, or visitors share one | Use Cloudflare's `CF-Connecting-IP`; verify after each change to it ([06 §5](06-security.md#5-rate-limiting)) |
| Token in `localStorage` | XSS could steal it | CSP, React escaping, 60-min expiry ([ADR-0006](adr/0006-jwt-bearer-in-local-storage.md)) |
| `EMAIL_ALREADY_REGISTERED` reveals which emails exist | Account enumeration | Accepted for UX; rate limit slows probing |
| No draw.io CLI at design time | PNGs missing until exported | Export command in [diagrams/README.md](diagrams/README.md) |
| Vercel preview URLs aren't in the CORS allow-list | Preview builds can't call the API | Accepted; test previews against a local API |

---

## Questions a reviewer might ask

1. **Why require login to browse events? It hurts UX.**
   The PDF lists them under "Events (Protected)". Deviating from a spec the reviewers
   wrote is a bigger risk than a login screen, and it's a one-line change if they disagree.
2. **Why 403 rather than 404 for someone else's booking?**
   The spec states it as a permission rule ("only the user who made it"), and the test
   should read the same way. The cost is that it confirms the ID exists; ObjectIds are not
   secrets in this app.
3. **Why block deleting an event with bookings instead of cascading?**
   A cascade silently destroys users' purchase history. A 409 tells the admin what to do,
   and snapshots keep cancelled bookings readable after the event is gone.
4. **Why integer paise and not a decimal?**
   Integers are exact and native to both JSON and Mongo. `Decimal128` needs encoding in
   every repository and still has to be formatted for display.
5. **What would you cut first, and what would you never cut?**
   The OpenAPI drift check first. Never the atomic booking and cancel, because the whole
   kata turns on "seats available must not change" when a request is invalid or fails.
