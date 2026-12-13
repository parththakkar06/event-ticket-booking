# 07 · Test plan

## 1. TDD commit pattern (R31, R33, R34)

One **behaviour** per cycle. Each cycle produces two or three commits:

| Step | Commit | Contents | Rule |
|---|---|---|---|
| Red | `test: <behaviour>` | One new failing test (plus any fixture it needs) | **Run it and see it fail for the right reason** (assertion, not an import error) before committing |
| Green | `feat: <behaviour>` | The minimum production code to pass | Whole suite green before committing |
| Refactor | `refactor: <what>` | Structure only, no behaviour change | Only when it improves the code; suite green before and after |

Other types: `fix:` (a bug a new test exposed), `chore:` / `build:` / `ci:` (tooling,
no behaviour), `docs:`.

**Every commit**

- is made with `git commit --cleanup=verbatim` so the two empty lines survive;
- ends with two empty lines and exactly `Co-authored-by: Claude <noreply@anthropic.com>`;
- says in the body what the AI did and what was done by hand, when that helps (R34 example in the PDF).

Example:

```
test: reject booking when tickets exceed seats available

Seats must stay unchanged and the error code must be INSUFFICIENT_SEATS.


Co-authored-by: Claude <noreply@anthropic.com>
```

**Tests that pass on first run.** Sometimes a new test passes immediately because the
design already covers it (for example, admins can book). Before committing such a test,
break the code on purpose, watch the test fail, then restore. Commit it as
`test: <behaviour> (characterisation)` so the history stays honest.

**Concurrency tests are the exception (T140–T143, T102).** They must go red only
because of a real race in code that was written honestly as the minimum, never because
we broke something on purpose. If one passes on its first run, we don't force a red:
the commit says plainly that it passed immediately and why.

**Why the naive versions must run without a transaction.** If the first booking
implementation did its read-check-write *inside* a transaction, the write to the event
document would make concurrent transactions conflict and retry, which serialises them.
T140 would then pass at once and the red would never happen. So the order is:

1. T090–T097 are made green by the simplest code: read the event, check seats in
   Python, then an unconditional `$inc` and a booking insert. **No transaction**, no
   conditional filter.
2. T140 goes red: parallel requests all read the same seat count before any of them
   writes, so seats go negative and more than 10 bookings exist.
3. Green: move the check into the update filter (`seats_available ≥ n`).
4. T098 goes red (a failed insert leaves seats decremented). Green: wrap the decrement
   and the insert in `uow.run(...)`.

Cancel follows the same order: the naive cancel (read the booking, check its status,
set `cancelled`, `$inc` the seats) runs without a transaction; T141 goes red on the
race; the conditional `status: "confirmed"` filter makes it green; then T125 brings in
the transaction.

**Pushing.** Push after green or refactor commits, so CI runs on green heads. The red
commits stay in history; that's the evidence of red-green-refactor.

## 2. Levels and tools

| Level | Scope | Tools | Database |
|---|---|---|---|
| **Unit (U)** | Pure functions and small classes: rules, schemas, token service, rate limiter, filter builder | `pytest` | none |
| **Integration (I)** | Through HTTP: router → service → repository → Mongo | `pytest-asyncio`, `httpx.AsyncClient` with `ASGITransport` | **real** single-node replica set |
| **Component (F)** | React components and pages | Vitest, React Testing Library, `user-event`, MSW | none (network mocked with real envelope shapes) |
| **Manual** | Visual design, responsiveness, deployed smoke test | Checklist §6 and [08 §7](08-deployment.md#7-post-deploy-checklist) | Atlas |

No fake repositories ([ADR-0003](adr/0003-test-against-real-mongo.md)): correctness lives in
conditional updates and transactions, and an in-memory fake would pass while the real
thing breaks. Fault injection (T098, T125) wraps the real repository instead.

No browser end-to-end suite: time-boxed out. The deployed smoke checklist covers the
golden path by hand.

**Coverage targets:** backend ≥ 90 % line and branch on `app/` (excluding `app/scripts`);
frontend ≥ 70 % on `src/features` and `src/lib`. Coverage is a guide; behaviours in this
plan are the bar.

## 3. Test infrastructure

| Piece | Behaviour |
|---|---|
| Mongo | `docker compose up -d mongo` (single-node replica set, healthcheck waits for `rs.initiate`). CI uses the same file |
| Database per run | `event_booking_test_<uuid>`; dropped at session end |
| Isolation | Collections emptied before each integration test; indexes created once per session by the real `ensure_indexes()` |
| App | `create_app(settings)` with test settings; `httpx.AsyncClient(transport=ASGITransport(app))` |
| Clock | `FrozenClock` injected via dependency override; tests move it with `clock.advance(...)` |
| Rate limiter | Reset before every test (`app.state.rate_limiter.reset()`); only T033 exercises it |
| Barrier hook | `PausingBookingRepository` (tests only) wraps the real booking repository. On its **first** `has_confirmed_for_event` call it signals `reached` and awaits `release` (5 s timeout, so a bug fails instead of hanging); later calls pass straight through. Installed via dependency override in T143 only |
| Factories | `make_user(role=...)`, `auth_headers(user)`, `make_event(**overrides)` writing through the API (admin) so tests use the real paths |
| Hasher | Real Argon2 (fast enough; swap via the port only if the suite slows) |
| Reports | `pytest --cov --cov-branch --junitxml=reports/junit.xml --cov-report=html:reports/coverage`; Vitest `--coverage` and JUnit reporter. CI uploads both as artifacts (R36) |

## 4. Backend cycles, in order

Build order follows value and the cut list ([01 §4](01-requirements.md#4-polish-cut-order)):
core first, then the POLISH items most likely to be cut.

### Phase 0: walking skeleton

Tooling commits (`build:`, `chore:`, `ci:`): `uv` project, ruff, mypy, pytest config,
`docker-compose.yml`, CI workflow running an empty suite.

| ID | Level | Behaviour | Req |
|---|---|---|---|
| T001 | I | `GET /api/health` returns 200 `{status: ok}` after pinging Mongo; 503 `SERVICE_UNAVAILABLE` when the ping fails | R1, R2, X10 |
| T002 | I | The test database supports multi-document transactions (fails fast without a replica set) | R2, X4 |
| T004 | I | Unknown route returns 404 with the error envelope `NOT_FOUND`; a wrong method on a known route returns 405 `METHOD_NOT_ALLOWED` | A17 |
| T005 | I | CORS: a configured origin gets `Access-Control-Allow-Origin`; any other origin gets none (as [08 §7](08-deployment.md#7-post-deploy-checklist) check 6) | 06 §3 |
| T007 | I | An unexpected exception returns 500 with exactly the `INTERNAL_ERROR` envelope (no stack trace, no exception text); the exception and its stack trace are logged | A17, 06 §6 |
| T008 | I | An unexpected exception on a request from a configured origin returns 500 with `Access-Control-Allow-Origin` and the `INTERNAL_ERROR` envelope, so the SPA can read it | A17, 06 §3 |

### Phase 1: pure rules (unit)

| ID | Level | Behaviour | Req |
|---|---|---|---|
| T010 | U | `normalise_event_code` trims and uppercases; rejects codes outside `^[A-Z0-9-]{3,20}$` | R12, A10 |
| T011 | U | Event create schema: offset-less datetime, unknown category, price < 0 or > 10 000 000, seats < 1 or > 100 000, unknown fields are rejected | R11 |
| T012 | U | `total_price(unit_price_paise, tickets)` multiplies exactly; 0 price gives 0 | R16, A12 |
| T014 | U | `can_cancel` is true only for confirmed bookings strictly before `starts_at` | R20, R28 |
| T015 | U | Token service: round-trips `sub`; rejects tokens expired by the injected clock, tampered, wrong-secret, `alg: none` and missing-claim tokens | R5 |
| T016 | U | Search filter builder: escapes regex characters, case-insensitive, ANDs filters, always adds `starts_at > now` | R8, A21 |

### Phase 2: authentication

| ID | Level | Behaviour | Req |
|---|---|---|---|
| T020 | I | Register returns 201 with token and user; role is `user`; email stored lowercased | R3 |
| T021 | I | Register with a `role` field returns 422 and creates no user | R3, A1 |
| T022 | I | Register with an existing email in different case returns 409 `EMAIL_ALREADY_REGISTERED` | R3 |
| T023 | I | Register with invalid email or 7-char password returns 422 with `details` per field | R3, A17 |
| T024 | I | Stored password is an Argon2id hash; no response contains it | R3, A24 |
| T025 | I | Login with correct credentials returns 200 and a token that works on `/api/auth/me` | R4 |
| T026 | I | Login with a wrong password returns 401 `INVALID_CREDENTIALS` | R4 |
| T027 | I | Login with an unknown email returns the identical 401 body | R4, A5 |
| T028 | I | Protected endpoint without a token returns 401 `UNAUTHENTICATED` | R5 |
| T029 | I | Expired token (clock advanced 61 min) and tampered token return 401 | R5, R45 |
| T031 | I | Token of a deleted user returns 401 | R45 |
| T032 | I | `GET /api/auth/me` returns id, name, email, role | X10 |
| T034 | I | `create_admin` with a new email creates an admin who can log in and use an admin endpoint | A1 |
| T035 | I | `create_admin` with an existing email (any case) promotes that user, never asks for a name or password, and keeps the old ones | A1 |
| T036 | I | `create_admin` rejects an invalid email or a 7-character password and creates no user | A1, A5 |
| T144 | I | `seed_events` adds six events on days to come, in every category | R41 |
| T145 | I | A second `seed_events` adds only what is missing and changes no existing event | R41 |
| T146 | I | `seed_events` stops with the API's reason for a wrong password or a user who isn't an admin, and adds nothing | R41 |

### Phase 3: event administration

Delete starts as the simplest code that passes T055: a plain delete. T056–T057 (end of
Phase 5, once bookings exist) add the confirmed-bookings check, still **without a
transaction**. T143 (Phase 7) forces the race that breaks it.

| ID | Level | Behaviour | Req |
|---|---|---|---|
| T040 | I | Admin creates an event: 201, normalised code, UTC time, all R11 fields, `Location` header | R6, R11 |
| T041 | I | Non-admin create returns 403 `ADMIN_ONLY` | R6 |
| T030 | I | A user promoted to admin in the DB can call an admin endpoint with their **existing** token; demoted, they get 403 | R45 |
| T042 | I | Unauthenticated create returns 401 | R6, R5 |
| T043 | I | Create with an existing code in different case returns 409 `EVENT_CODE_TAKEN` | R12 |
| T044 | I | Create with `starts_at` in the past returns 422 with `details` on `starts_at` | R44 |
| T045 | I | Invalid fields return 422 with one `details` entry per field | R11, A17 |
| T046 | I | A free event (price 0) can be created | R6, A12 |
| T048 | I | `PUT` with `seats_available` in the body returns 422 | A8 |
| T049 | I | `PUT`/`DELETE`/`add-seats` on an unknown or malformed id return 404 `EVENT_NOT_FOUND` | R9, R10, R17 |
| T050 | I | Admin updates an event: 200 with new values | R9 |
| T051 | I | Non-admin update returns 403 | R9 |
| T052 | I | Update to another event's code returns 409; updating with its own code succeeds | R12 |
| T053 | I | Update of a started event returns 409 `EVENT_ALREADY_STARTED` | A7 |
| T039 | I | Update with `starts_at` in the past returns 422 with `details` on `starts_at` | R44 |
| T055 | I | Delete an event without bookings: 204; then `GET` returns 404 (the `GET` check is added once T065 brings the route) | R10 |
| T047 | I | Non-admin delete returns 403 `ADMIN_ONLY` | R10 |
| T058 | I | Add seats: 200, seats increased; non-admin 403 | R17 |
| T059 | I | Add seats with 0, 2.5 or 100 001 returns 422; on a started event returns 409 | R17, A9 |

### Phase 4: listing, detail, search

| ID | Level | Behaviour | Req |
|---|---|---|---|
| T060 | I | List returns only events with `starts_at > now`, ascending | R7, A14 |
| T061 | I | Sold-out events are listed with `seats_available: 0` | R7, A16 |
| T062 | I | List without a token returns 401 | R7, A2 |
| T063 | I | `limit`/`offset` page correctly; `total` counts all matches | X2 |
| T064 | I | `limit` 0 or 51 and negative `offset` return 422 | X2 |
| T067 | I | `offset` over 100 000 returns 422 | X2 |
| T065 | I | `GET /api/events/:id` returns an event (also a started one); unknown returns 404 | X10 |
| T066 | I | `GET /api/events/:id` without a token returns 401 | X10, A2 |
| T070 | I | Search by partial name, case-insensitive | R8 |
| T071 | I | Search by venue | R8 |
| T072 | I | Search by category; an unknown category returns 422 | R8, A11 |
| T073 | I | Search by date range, both ends inclusive | R8 |
| T074 | I | Search by price range in paise | R8 |
| T075 | I | Several filters combine with AND | R8 |
| T076 | I | `name=.*` matches only names that literally contain `.*` | A21 |
| T077 | I | `?name[$ne]=x` is ignored as an unknown param and returns the unfiltered list | A21 |
| T078 | I | Inverted date or price range, a negative `min_price_paise` or `max_price_paise`, and text over 100 chars, return 422 | A21 |
| T068 | I | Search: `min_price_paise` or `max_price_paise` over 10 000 000, a `date_from` or `date_to` outside 2000–2100, and a NUL character in the text, return 422 with `details` on the field | A21 |
| T069 | I | Book with over 100 000 tickets, and create with `starts_at` outside 2000–2100, return 422 with `details` on the field | R13, R44 |
| T079 | I | Search never returns past events, even when `date_from` is in the past | A14 |

### Phase 5: booking

| ID | Level | Behaviour | Req |
|---|---|---|---|
| T090 | I | Book 2 tickets: 201; seats drop by 2; booking has user, event snapshot, tickets, unit and total price, `booked_at`, `confirmed` | R13, R16 |
| T091 | I | Tickets 0 or −1 return 422; seats unchanged | R14 |
| T092 | I | Tickets `2.5`, `"2"`, `true` or missing return 422; seats unchanged | R14 |
| T093 | I | Tickets > seats available return 409 `INSUFFICIENT_SEATS`; seats unchanged | R14 |
| T094 | I | Booking a sold-out event returns 409 `INSUFFICIENT_SEATS` | A16 |
| T095 | I | Booking an unknown event returns 404 | R13 |
| T096 | I | Booking an event whose `starts_at` has passed returns 409 `EVENT_ALREADY_STARTED` | R15 |
| T097 | I | A price change after booking doesn't change the booking's total | R16 |
| T140 | I | **50 parallel 1-ticket bookings on 10 seats → exactly 10 succeed, seats 0.** Goes red against the naive read-check-write, which runs **without a transaction** at this point (see §1); green with the conditional `$inc` | X1, R42 |
| T098 | I | Fault injected after the seat decrement → no booking, seats unchanged. Red until booking runs in a transaction | R42 |
| T103 | I | An admin can book (characterisation) | A3 |
| T104 | I | Booking without a token returns 401; seats unchanged | R13, A2 |
| T054 | I | Update refreshes the snapshot on existing bookings but not their prices | D5, R16 |
| T056 | I | Delete an event with a confirmed booking returns 409 `EVENT_HAS_BOOKINGS` | R10, A6 |
| T057 | I | Delete an event whose bookings are all cancelled: 204; the booking still shows its snapshot in `bookings/me` (the test cancels through the API and checks `bookings/me` after the delete) | R10, A6 |

### Phase 6: my bookings and cancelling

| ID | Level | Behaviour | Req |
|---|---|---|---|
| T110 | I | `bookings/me` returns the caller's bookings, newest first, with snapshot and `can_cancel` | R18, A20 |
| T111 | I | `bookings/me` paginates | X2 |
| T112 | I | `bookings/me` never includes another user's bookings | R18 |
| T113 | I | `GET /api/bookings/me` and `POST /api/bookings/:id/cancel` without a token return 401 | R18, R19, A2 |
| T120 | I | Cancel: 200, `cancelled`, `cancelled_at` set, seats returned | R21 |
| T121 | I | Cancel an unknown or malformed booking id returns 404 `BOOKING_NOT_FOUND` | R19 |
| T122 | I | Cancel another user's booking (also as admin) returns 403 `NOT_BOOKING_OWNER` | R19, A4 |
| T123 | I | Cancel twice returns 409 `BOOKING_ALREADY_CANCELLED`; seats returned once | R22 |
| T124 | I | Cancel after `starts_at` returns 409 `EVENT_ALREADY_STARTED`; booking stays confirmed; seats unchanged | R20 |
| T141 | I | **10 parallel cancels of one booking → exactly one succeeds, seats returned once.** Red against the naive read-then-write, which runs **without a transaction** at this point; green with the conditional status filter | R43 |
| T125 | I | Fault injected in the seat return → booking stays confirmed, seats unchanged. Red until cancel runs in a transaction | R42 |

### Phase 7: remaining concurrency

| ID | Level | Behaviour | Req |
|---|---|---|---|
| T142 | I | 20 bookings and 5 add-seats in parallel: final seats = initial + added − booked. Expected to pass on first run (both sides already use `$inc`); committed as characterisation and said so | X1, A8 |
| T143 | I | **Delete vs book, forced interleaving.** A barrier pauses the delete right after it finds no confirmed bookings; a booking then commits; the delete is released. Expect delete → 409 `EVENT_HAS_BOOKINGS`, booking 201, event still present. Deterministic: red every run against Phase 3's check-then-delete without a transaction, green once delete runs in `uow.run(...)` | D4, A6 |

### Phase 8: POLISH in reverse cut order

| ID | Level | Behaviour | Req |
|---|---|---|---|
| T013 | U | Sliding window: allows N hits per window, rejects N+1, recovers after the window; `retry_after` correct; `reset()` clears | R46 |
| T033 | I | 6th login within 60 s from one IP returns 429 `RATE_LIMITED` with `Retry-After`; `CF-Connecting-IP` is the key when proxy trust is on, else the rightmost `X-Forwarded-For` entry; a rejection logs the key's source and never a header's value | R46 |
| T003 | I | (Cut with X8) A direct insert with `seats_available: -1` is rejected by the collection validator | X8 |
| T099 | I | Same `Idempotency-Key` twice → 201 then 200 with the same booking; seats decremented once | X5 |
| T100 | I | Same key with different tickets → 409 `IDEMPOTENCY_KEY_REUSED` | X5 |
| T147 | I | Two requests with one key race for the last seats (barrier after the first one's key lookup) → 201 and 200 with the same booking | X5 |
| T101 | I | Without a key, two identical requests create two bookings | A19 |
| T102 | I | 10 parallel requests with one key → one booking, seats decremented once | X5 |
| T006 | I | (Cut with X11) Every response, errors included, carries `X-Request-ID`; a valid incoming one is reused | X11 |

## 5. Frontend tests

Written test-first per component, with the same commit pattern. MSW handlers return the
real envelope shapes from [04](04-api-contract.md).

| ID | Behaviour | Req |
|---|---|---|
| F01 | App renders the router; `/` redirects to `/login` without a token; production build succeeds in CI | R23 |
| F02 | Login: client validation; success stores the token and navigates to `next`; `INVALID_CREDENTIALS` shows a message | R4, R24 |
| F03 | Register: field errors from `details` appear under the right inputs; success logs in | R3, R24 |
| F04 | Dashboard lists events with ₹ price ("Free" for 0), local date and time with zone, seats left | R25, A12, A13 |
| F05 | Filters update the URL and call `/search`; clearing filters calls `/events`; a refused search hides the earlier results until the form is corrected; pagination controls work | R26, X2 |
| F06 | Book is disabled and "Sold out" shown when seats are 0 | R27 |
| F07 | Book is disabled and "Started" shown when `starts_at` has passed (fake timers) | R27, A14 |
| F08 | Book dialog: quantity limited to seats left; live total; submit disabled while pending; sends `Idempotency-Key`; `INSUFFICIENT_SEATS` shown inline; success refreshes the list | R13, R14, R27, X5 |
| F09 | My Bookings lists bookings with status badges and totals | R18, R28 |
| F10 | Cancel shows only when `can_cancel`; it opens a dialog naming the event and the ticket count; keeping the booking sends nothing; confirming cancels and updates the row | R28 |
| F11 | Admin event form: validation mirrors the server; `EVENT_CODE_TAKEN` lands on the code field; edit loads from `GET /api/events/:id` | R6, R9, R29 |
| F12 | Delete dialog: confirm deletes; `EVENT_HAS_BOOKINGS` is explained | R10, R29 |
| F13 | Add seats dialog works; admin navigation and routes are hidden from non-admins | R17, R29 |
| F14 | "Waking up the server" banner appears when `/api/health` takes over 2 s and disappears when it answers | X6 |
| F15 | Any 401 clears the token and redirects to `/login?next=...` | R5, R45 |

## 6. Process and delivery checklist

Checked before submission.

| Req | Check |
|---|---|
| R30 | Manual pass at 375, 768 and 1280 px; keyboard-only booking flow; focus visible; contrast AA (browser devtools) |
| R31 | `git log --oneline` shows `test:` → `feat:` pairs for every backend behaviour; coverage report meets targets |
| R32 | `ruff`, `mypy --strict`, ESLint and `tsc` clean in CI |
| R33 | Small commits; messages describe behaviour |
| R34 | `git log --format=%B` shows the trailer on every commit after two empty lines |
| R35 | README has explanation, local setup for both apps, screenshots, "My AI Usage" (tools, how, reflection) |
| R36 | CI artifacts (JUnit + coverage) and a test summary in the README |
| R37 | `prompts/` contains every session export, unedited |
| R38 | First commit dated after receipt (`4ae76dd`, 11 Dec 2026) |
| R39 | All code written in this repo in these sessions |
| R40 | Repo made public, or bundle created and verified |
| R41 | Deployed URLs in the README; post-deploy checklist passed |
| X7 | `curl -sI https://<spa>` shows the CSP and other headers |
| X3 | CI workflow green on `main` for both jobs; artifacts present |
| X9 | Regenerate the types with `npm run generate:api`; `git diff` shows no change. By hand, since the CI drift check was cut |

---

## Questions a reviewer might ask

1. **Why integration tests against a real database instead of mocks?**
   The bugs that matter here (overselling, double cancels, half-written bookings) live in
   Mongo's conditional updates and transactions. A mock would pass while production
   oversells. Pure rules still get fast unit tests.
2. **How did you get a red test for concurrency, when the design already solves it?**
   The first booking implementation is the minimum that passes the single-request tests:
   read, check, write, with no transaction. T140 then fails with oversold seats because
   of a real race, and the conditional `$inc` is the change that makes it pass. If it had
   run inside a transaction, write conflicts would have serialised the requests and the
   test would never have gone red. We never break code on purpose to get a concurrency
   test to fail.
3. **Isn't one commit per red step noisy?**
   It's the evidence the brief asks for, and it keeps each change reviewable. Pushing only
   green heads keeps CI meaningful.
4. **How do you test time-based rules without sleeping?**
   A `Clock` port. Tests inject a frozen clock and advance it, so "event has started" or
   "token expired" are instant and deterministic.
5. **How do you keep tests independent when they share one database?**
   Each run gets its own database, collections are emptied before each test, and the
   rate limiter is reset. Tests build their data through the API.
