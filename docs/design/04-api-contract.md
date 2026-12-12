# 04 · API contract

Base URL: `https://<render-service>.onrender.com` in production, `http://localhost:8000` locally.
All paths from the PDF are kept exactly. Endpoints we added are marked **Addition**.

## 1. Conventions

| Topic | Rule |
|---|---|
| Format | JSON, UTF-8. Request bodies reject unknown fields (`extra="forbid"`) → 422. |
| Auth | `Authorization: Bearer <jwt>`. "user" = any authenticated user; "admin" = role `admin` **read from the database** on each request (R45). |
| IDs | 24-hex ObjectId strings. A malformed id returns the resource's 404 code, never 422. |
| Times | ISO-8601. Requests **must** include an offset (`Z` or `+05:30`); naive times → 422. The year as sent must be 2000–2100. Responses are always UTC with `Z`. |
| Money | Integer paise (`price_paise`), INR. `0` means free. |
| Limits | Every number and date has an upper and lower limit, so no value can be too big for the database. Outside them → 422 with the field in `details`. |
| Integers | JSON integers only. `2.5`, `"2"` and `true` are rejected for integer fields (strict validation). |
| Pagination (X2) | Query `limit` (1–50, default 20) and `offset` (0–100 000, default 0). Response `{ "items": [...], "total": n, "limit": l, "offset": o }`. |
| Headers | Every response carries `X-Request-ID` (POLISH X11, built last). 429 responses carry `Retry-After` (seconds). |
| CORS | Allowed origins from `CORS_ORIGINS`; methods `GET, POST, PUT, DELETE`; request headers `Authorization, Content-Type, Idempotency-Key`; exposed `X-Request-ID, Retry-After`. No credentials (Bearer, not cookies). |

### Error envelope

```json
{ "error": { "code": "EVENT_CODE_TAKEN", "message": "An event with code COLDPLAY-MUM-26 already exists." } }
```

Validation errors add `details`:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request has invalid fields.",
    "details": [
      { "field": "tickets", "message": "Must be a whole number of at least 1." }
    ]
  }
}
```

`field` is the dotted path inside the body or the query parameter name. Clients rely on
`code`; `message` may change.

## 2. Error codes

| Code | Status | When |
|---|---|---|
| `VALIDATION_ERROR` | 422 | Malformed body, query or header; rule-level input checks (past `starts_at`, inverted ranges) |
| `UNAUTHENTICATED` | 401 | Missing, malformed, expired or tampered token; user no longer exists |
| `INVALID_CREDENTIALS` | 401 | Wrong email or password (same response for both) |
| `ADMIN_ONLY` | 403 | Authenticated non-admin calls an admin endpoint |
| `NOT_BOOKING_OWNER` | 403 | Cancelling another user's booking (A4) |
| `EVENT_NOT_FOUND` | 404 | Unknown or malformed event id |
| `BOOKING_NOT_FOUND` | 404 | Unknown or malformed booking id |
| `NOT_FOUND` | 404 | Unknown route |
| `METHOD_NOT_ALLOWED` | 405 | Wrong method on a known route |
| `EMAIL_ALREADY_REGISTERED` | 409 | Register with an existing email (case-insensitive) |
| `EVENT_CODE_TAKEN` | 409 | Create or update with an existing code (R12) |
| `EVENT_ALREADY_STARTED` | 409 | Book, cancel, update or add seats once `now ≥ starts_at` (R15, R20, A7) |
| `INSUFFICIENT_SEATS` | 409 | Tickets > seats available, including sold out (R14, A16) |
| `EVENT_HAS_BOOKINGS` | 409 | Delete an event with confirmed bookings (A6) |
| `BOOKING_ALREADY_CANCELLED` | 409 | Cancel a cancelled booking (R22) |
| `IDEMPOTENCY_KEY_REUSED` | 409 | Same `Idempotency-Key` used for a different booking request (X5) |
| `RATE_LIMITED` | 429 | Too many login or register attempts (R46) |
| `INTERNAL_ERROR` | 500 | Unexpected failure; details only in logs |
| `SERVICE_UNAVAILABLE` | 503 | Health check cannot reach the database |

## 3. Shared response shapes

**User**
```json
{ "id": "6759a0aac2a4b81e2f3d4a01", "name": "Asha Rao", "email": "asha@example.com", "role": "user" }
```

**Token response**
```json
{ "access_token": "<jwt>", "token_type": "bearer", "expires_in": 3600, "user": { ...User } }
```

**Event**
```json
{
  "id": "6759a1f0c2a4b81e2f3d4a10",
  "code": "COLDPLAY-MUM-26",
  "name": "Coldplay: Music of the Spheres",
  "venue": "DY Patil Stadium, Navi Mumbai",
  "category": "concert",
  "starts_at": "2026-12-20T13:30:00Z",
  "price_paise": 450000,
  "seats_available": 118
}
```

**Booking**
```json
{
  "id": "6759a2b3c2a4b81e2f3d4a55",
  "event_id": "6759a1f0c2a4b81e2f3d4a10",
  "event": {
    "code": "COLDPLAY-MUM-26",
    "name": "Coldplay: Music of the Spheres",
    "venue": "DY Patil Stadium, Navi Mumbai",
    "category": "concert",
    "starts_at": "2026-12-20T13:30:00Z"
  },
  "tickets": 2,
  "unit_price_paise": 450000,
  "total_price_paise": 900000,
  "status": "confirmed",
  "booked_at": "2026-12-11T10:15:00Z",
  "cancelled_at": null,
  "can_cancel": true
}
```

---

## 4. Auth

![Register, log in and an authorised request](diagrams/png/04-seq-auth.png)

*Source: [diagrams/04-seq-auth.drawio](diagrams/04-seq-auth.drawio)*

### `POST /api/auth/register` (R3, A5)
Public. Rate limited: 3 per minute per client IP (R46).

Request:
```json
{ "name": "Asha Rao", "email": "Asha@Example.com", "password": "correct horse 42" }
```
| Field | Rule |
|---|---|
| `name` | 1–100 chars after trim |
| `email` | valid per email-validator (pydantic `EmailStr`), ≤ 254 chars; trimmed and stored lowercased |
| `password` | 8–128 chars |

Response **201**: Token response (role always `user`).

Errors: 409 `EMAIL_ALREADY_REGISTERED` · 422 `VALIDATION_ERROR` (including any `role` field) · 429 `RATE_LIMITED`.

### `POST /api/auth/login` (R4)
Public. Rate limited: 5 per minute per client IP (R46).

Request: `{ "email": "asha@example.com", "password": "correct horse 42" }`

Response **200**: Token response.

Errors: 401 `INVALID_CREDENTIALS` · 422 `VALIDATION_ERROR` · 429 `RATE_LIMITED`.

### `GET /api/auth/me` **Addition** (X10, R45)
Auth: user. Response **200**: User. Errors: 401 `UNAUTHENTICATED`.

Needed because the token carries only the user id; the SPA uses this to learn the name and role.

---

## 5. Events

### `GET /api/events` (R7, X2)
Auth: user. Upcoming events (`starts_at > now`), ascending by `starts_at`, then `code`.
Sold-out events are included.

Query: `limit`, `offset`.

Response **200**: `{ items: Event[], total, limit, offset }`.

Errors: 401 `UNAUTHENTICATED` · 422 `VALIDATION_ERROR` (bad paging).

### `GET /api/events/search` (R8, A21)
Auth: user. Upcoming events only, filters ANDed, same ordering as the list.

| Query param | Type | Rule |
|---|---|---|
| `name` | string | 1–100 chars, no NUL character (the database can't search for one); case-insensitive substring, regex characters taken literally |
| `venue` | string | as `name` |
| `category` | enum | one of the four categories |
| `date_from` | datetime with offset | `starts_at ≥ date_from` |
| `date_to` | datetime with offset | `starts_at ≤ date_to`; must be ≥ `date_from` |
| `min_price_paise` | int 0 – 10 000 000 | `price_paise ≥ min` |
| `max_price_paise` | int 0 – 10 000 000 | `price_paise ≤ max`; must be ≥ min |
| `limit`, `offset` | | pagination |

No filters returns the same result as `GET /api/events`. Unknown query params are ignored
(standard HTTP behaviour), never passed to the database.

Response **200**: page of Event. Errors: 401 · 422 `VALIDATION_ERROR` (bad types, too long, inverted range).

### `GET /api/events/:id` **Addition** (X10)
Auth: user. Returns the event whether or not it has started (the admin edit page needs it).

Response **200**: Event. Errors: 401 · 404 `EVENT_NOT_FOUND`.

### `POST /api/events` (R6, R11, R12, R44)
Auth: **admin**.

Request:
```json
{
  "code": "coldplay-mum-26",
  "name": "Coldplay: Music of the Spheres",
  "venue": "DY Patil Stadium, Navi Mumbai",
  "category": "concert",
  "starts_at": "2026-12-20T19:00:00+05:30",
  "price_paise": 450000,
  "seats_available": 120
}
```
| Field | Rule |
|---|---|
| `code` | trimmed, uppercased, then `^[A-Z0-9-]{3,20}$` |
| `name`, `venue` | 1–120 chars after trim |
| `category` | enum |
| `starts_at` | offset required; must be after now (R44) |
| `price_paise` | int 0 – 10 000 000 |
| `seats_available` | int 1 – 100 000 |

Response **201**: Event (code normalised, time in UTC). `Location: /api/events/{id}`.

Errors: 401 · 403 `ADMIN_ONLY` · 409 `EVENT_CODE_TAKEN` · 422 `VALIDATION_ERROR`.

### `PUT /api/events/:id` (R9, R12, A7, A8, D5)
Auth: **admin**. Full replacement of the editable fields.

Request: same as create **without** `seats_available` (sending it → 422; seats change
only through `add-seats`, booking and cancel).

Effects, in one transaction: update the event (only if it hasn't started); refresh the
`event` snapshot on all its bookings. Booking prices are never changed.

Response **200**: Event.

Errors: 401 · 403 `ADMIN_ONLY` · 404 `EVENT_NOT_FOUND` · 409 `EVENT_CODE_TAKEN` ·
409 `EVENT_ALREADY_STARTED` · 422 `VALIDATION_ERROR`.

### `DELETE /api/events/:id` (R10, A6)
Auth: **admin**. Allowed only when the event has no confirmed bookings (cancelled
bookings keep their snapshot).

Response **204**, no body.

Errors: 401 · 403 `ADMIN_ONLY` · 404 `EVENT_NOT_FOUND` · 409 `EVENT_HAS_BOOKINGS`.

### `POST /api/events/:id/add-seats` (R17, A7, A9)
Auth: **admin**. Request: `{ "seats": 50 }` (int 1 – 100 000).

Atomic `$inc`, only while the event hasn't started.

Response **200**: Event with the new `seats_available`.

Errors: 401 · 403 `ADMIN_ONLY` · 404 `EVENT_NOT_FOUND` · 409 `EVENT_ALREADY_STARTED` · 422 `VALIDATION_ERROR`.

---

## 6. Bookings

### `POST /api/events/:id/book` (R13–R16, R42, X1, X5)
Auth: user (admins too, A3).

Headers: `Idempotency-Key` **optional**, 1–100 printable ASCII chars.

Request: `{ "tickets": 2 }` (strict int 1 – 100 000, the cap on seats).

Effects, in one transaction: decrement seats only if `seats_available ≥ tickets` and the
event hasn't started; insert the booking with the price snapshot.

Response **201**: Booking. (No `Location` header: there is no single-booking GET endpoint.)

With `Idempotency-Key`:

| Situation | Response |
|---|---|
| First request with this key | 201, new booking |
| Same key, same event and tickets | **200**, the original booking; seats not touched again |
| Same key, different event or tickets | 409 `IDEMPOTENCY_KEY_REUSED` |

Errors (checked in this order on the failure path): 401 · 404 `EVENT_NOT_FOUND` ·
409 `EVENT_ALREADY_STARTED` · 409 `INSUFFICIENT_SEATS` · 409 `IDEMPOTENCY_KEY_REUSED` ·
422 `VALIDATION_ERROR`. On every error, `seats_available` is unchanged (R14).

### `GET /api/bookings/me` (R18, A20, X2)
Auth: user. The caller's bookings (confirmed and cancelled), newest `booked_at` first.

Query: `limit`, `offset`. Response **200**: page of Booking (with `can_cancel`).

Errors: 401 · 422.

### `POST /api/bookings/:id/cancel` (R19–R22, R42, R43)
Auth: user. No body.

Effects, in one transaction: `confirmed → cancelled` for the caller's booking; return
its tickets with `$inc` only if the live event hasn't started.

Response **200**: Booking with `status: "cancelled"`, `cancelled_at` set, `can_cancel: false`.

Errors (checked in this order on the failure path): 401 · 404 `BOOKING_NOT_FOUND` ·
403 `NOT_BOOKING_OWNER` · 409 `BOOKING_ALREADY_CANCELLED` · 409 `EVENT_ALREADY_STARTED`.

---

## 7. Health

### `GET /api/health` **Addition** (X6, X10)
Public. Pings MongoDB.

Response **200** `{ "status": "ok" }` · **503** `SERVICE_UNAVAILABLE` envelope.

Used by Render's health check and by the SPA's "waking up" state.

---

## 8. Endpoint summary

| Method | Path | Auth | Success | Source |
|---|---|---|---|---|
| POST | `/api/auth/register` | public | 201 | PDF |
| POST | `/api/auth/login` | public | 200 | PDF |
| GET | `/api/auth/me` | user | 200 | Addition |
| GET | `/api/events` | user | 200 | PDF |
| GET | `/api/events/search` | user | 200 | PDF |
| GET | `/api/events/:id` | user | 200 | Addition |
| POST | `/api/events` | admin | 201 | PDF |
| PUT | `/api/events/:id` | admin | 200 | PDF |
| DELETE | `/api/events/:id` | admin | 204 | PDF |
| POST | `/api/events/:id/book` | user | 201 / 200 | PDF |
| POST | `/api/events/:id/add-seats` | admin | 200 | PDF |
| GET | `/api/bookings/me` | user | 200 | PDF |
| POST | `/api/bookings/:id/cancel` | user | 200 | PDF |
| GET | `/api/health` | public | 200 | Addition |

Interactive docs: FastAPI serves OpenAPI at `/docs` and `/openapi.json`. The SPA's
TypeScript types are generated from `/openapi.json` (X9).

---

## Questions a reviewer might ask

1. **Why 409 for "not enough seats" rather than 400?**
   The request is well-formed; the event's current state refuses it. 409 Conflict says
   exactly that, and separates it from 422 where the client must change its input.
2. **Why return 200 rather than 201 for an idempotent replay?**
   Nothing new was created. 200 with the original booking tells the client "this
   already happened", and it's how Stripe-style idempotency usually behaves.
3. **Why does `PUT` reject `seats_available`?**
   Setting an absolute seat count races with bookings and could wipe out sales. Seats
   only move through atomic increments, so there's no lost update.
4. **Why does the failure path have a fixed check order?**
   When the conditional update matches nothing, one follow-up read decides the error.
   A fixed order makes the result deterministic and testable: a missing event is always
   404 even if it would also be "started".
5. **Why ignore unknown query params but reject unknown body fields?**
   Ignoring query params is normal HTTP behaviour and harmless, since they never reach
   Mongo. Unknown body fields usually mean a client bug or a mass-assignment attempt
   (`role`), so they fail loudly.
