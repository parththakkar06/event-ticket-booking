# 02 · Architecture

A **layered monolith**: one FastAPI service, one React SPA, one MongoDB database.
No queues, caches, or microservices: nothing in the requirements needs them.

## 1. System context and containers

![System context and containers](diagrams/png/01-system-context.png)

*Source: [diagrams/01-system-context.drawio](diagrams/01-system-context.drawio)*

| Container | Technology | Responsibility |
|---|---|---|
| SPA (R23) | React 19, TypeScript, Vite, Tailwind, TanStack Query | UI, client-side validation, token storage |
| API (R1) | Python 3.12, FastAPI, PyMongo async API | Auth, business rules, persistence, error envelope |
| Database (R2) | MongoDB Atlas (replica set) | Users, events, bookings; transactions |

The SPA talks to the API over HTTPS with a Bearer token. The API is the only
component that talks to MongoDB.

## 2. Backend layers

![Backend layers and components](diagrams/png/02-backend-layers.png)

*Source: [diagrams/02-backend-layers.drawio](diagrams/02-backend-layers.drawio)*

| Layer | Knows about | Does | Never does |
|---|---|---|---|
| **api** (routers, schemas, dependencies, error handlers) | services, domain | HTTP: parse and validate input, authenticate, call one service method, shape the response, map domain errors to status codes | Business rules, Mongo queries |
| **services** | domain (models, errors, ports) | One method per use case: enforce rules, open the transaction, call repositories | HTTP, Mongo types |
| **domain** | nothing | Models, enums, pure rules (`normalise_event_code`, `total_price`, `can_cancel`), error classes, ports (Protocols) | I/O of any kind |
| **infrastructure** | domain | Implements ports: Mongo repositories and unit of work, Argon2 hasher, JWT service, system clock, rate limiter | Business decisions |

### Dependency direction

```
api ──► services ──► domain ◄── infrastructure
 │                                   ▲
 └──────── composition (main.py) ────┘
```

- `domain` imports nothing from the app.
- `services` depend on `domain.ports` Protocols, never on PyMongo.
- `infrastructure` implements those Protocols.
- Only `app/main.py` (the composition root) and `app/api/dependencies.py` know which
  concrete class backs each port. Tests override dependencies there.

This is Dependency Inversion where it pays: services can be read and reasoned about
without Mongo, and the persistence technology stays in one folder. We do **not** add
interfaces where there is only one caller and no test seam (for example, schemas and
routers are concrete).

### Ports (domain/ports.py)

| Port | Implemented by | Why it is a port |
|---|---|---|
| `UserRepository`, `EventRepository`, `BookingRepository` | `infrastructure/mongo/*_repository.py` | Keeps Mongo out of services |
| `UnitOfWork` | `infrastructure/mongo/unit_of_work.py` | Services own the transaction boundary: `run(work)` ([ADR-0002](adr/0002-unit-of-work-owns-transactions.md)) |
| `Clock` | `SystemClock`; tests use `FrozenClock` | Every time rule (upcoming, past, cancel window) is testable |
| `PasswordHasher` | `Argon2PasswordHasher` (pwdlib) | Tests can use a fast hasher |
| `TokenService` | `JwtTokenService` (PyJWT) | Isolates the JWT library |
| `RateLimiter` | `SlidingWindowRateLimiter` | Injectable and resettable in tests ([ADR-0009](adr/0009-in-memory-rate-limiter.md)) |

### Transactions

Services that write more than one document pass their steps as a callback:
`await uow.run(work)`, where `work` is `async def work(tx) -> T`. The Mongo
implementation wraps PyMongo's `session.with_transaction`, which retries on
`TransientTransactionError` and `UnknownTransactionCommitResult`.

It is a callback, not an `async with` block, on purpose: a `with` block cannot be
re-executed, and retrying is exactly what `with_transaction` needs to do.

> **Rule: the transaction callback may run more than once.** Nothing inside it may have
> an effect outside the database: no logging of success, no metrics, no HTTP calls, no
> mutation of in-memory state. Services log and return **after** the transaction has
> committed. Raising a domain error inside the callback aborts the transaction.

Details in [05-concurrency.md](05-concurrency.md).

## 3. Folder structure

### Repository

```
event-ticket-booking/
├── backend/
├── frontend/
├── docs/design/
├── prompts/              # raw AI session exports, never edited
├── docker-compose.yml    # mongo (single-node replica set) + api (X4)
├── .github/workflows/ci.yml   # CI (X3)
└── README.md
```

### Backend

```
backend/
├── pyproject.toml            # uv; ruff, mypy, pytest config
├── Dockerfile
├── .env.example
├── app/
│   ├── main.py               # create_app(): composition root, lifespan (connect, ensure_indexes)
│   ├── config.py             # Settings (pydantic-settings), fails fast
│   ├── domain/
│   │   ├── models.py         # User, Event, Booking, EventSnapshot, Role, Category, BookingStatus
│   │   ├── rules.py          # normalise_event_code, total_price, can_cancel
│   │   ├── errors.py         # DomainError and subclasses, each with a stable code
│   │   └── ports.py          # Protocols: repositories, UnitOfWork, Clock, PasswordHasher, TokenService, RateLimiter
│   ├── services/
│   │   ├── auth_service.py
│   │   ├── event_service.py
│   │   └── booking_service.py
│   ├── infrastructure/
│   │   ├── mongo/
│   │   │   ├── client.py         # AsyncMongoClient factory
│   │   │   ├── unit_of_work.py   # MongoUnitOfWork (with_transaction)
│   │   │   ├── setup.py          # ensure_indexes(), collection validators (X8)
│   │   │   ├── user_repository.py
│   │   │   ├── event_repository.py
│   │   │   └── booking_repository.py
│   │   ├── security/
│   │   │   ├── password_hasher.py
│   │   │   └── jwt_tokens.py
│   │   ├── clock.py
│   │   └── rate_limiter.py
│   ├── api/
│   │   ├── dependencies.py   # get_current_user, require_admin, service providers
│   │   ├── errors.py         # error codes → HTTP status; exception handlers; unexpected errors → 500; envelope
│   │   ├── middleware.py     # X-Request-ID (X11, POLISH)
│   │   ├── schemas/          # request and response models (auth, events, bookings, common)
│   │   └── routers/          # health, auth, events, bookings
│   └── scripts/
│       ├── create_admin.py
│       └── seed_events.py    # sample events, added through the API
└── tests/
    ├── unit/                 # pure rules, limiter, token service
    └── integration/          # through HTTP against a real replica set
```

**Route order note:** `GET /api/events/search` is declared before `GET /api/events/{id}`,
otherwise FastAPI would treat `search` as an id.

### Frontend

```
frontend/
├── index.html
├── vite.config.ts
├── vercel.json               # SPA rewrite, CSP and security headers (X7)
├── .env.example              # VITE_API_BASE_URL
└── src/
    ├── main.tsx
    ├── App.tsx               # routes
    ├── api/
    │   ├── schema.d.ts       # generated from the API's openapi.json (do not edit)
    │   ├── client.ts         # fetch wrapper: base URL, Bearer header, envelope → ApiError
    │   ├── auth.ts           # useLogin, useRegister, useMe
    │   ├── events.ts         # useEvents, useSearchEvents, useEvent, admin mutations
    │   └── bookings.ts       # useMyBookings, useBook, useCancel
    ├── auth/
    │   ├── tokenStorage.ts
    │   ├── AuthProvider.tsx
    │   ├── RequireAuth.tsx
    │   └── RequireAdmin.tsx
    ├── features/
    │   ├── auth/             # LoginPage, RegisterPage
    │   ├── events/           # EventsPage, EventCard, SearchFilters, BookDialog
    │   ├── bookings/         # MyBookingsPage, BookingCard
    │   └── admin/            # AdminEventsPage, EventForm, AddSeatsDialog, DeleteEventDialog
    ├── components/           # Button, Input, Select, Dialog, Badge, Pagination, Toast, ServerWakingBanner
    ├── lib/                  # money.ts, dates.ts, eventAvailability.ts
    └── test/                 # setup.ts, msw handlers
```

## 4. Request lifecycle

1. `RequestIdMiddleware` assigns `X-Request-ID` (or reuses a valid incoming one). POLISH X11, built in Phase 8.
2. CORS middleware checks the origin. Inside it, `UnexpectedErrorMiddleware` turns any
   exception nothing else handles into the 500 envelope (§5).
3. FastAPI validates path, query and body against Pydantic schemas (`extra="forbid"`).
   Failures become `422 VALIDATION_ERROR` with `details`.
4. `get_current_user` decodes the JWT (R5), loads the user by id, rejects if missing (401).
   `require_admin` checks the **database** role (403).
5. The router calls one service method with plain values and the current user.
6. The service applies rules, runs the transaction, and returns domain models or raises
   a `DomainError`.
7. The router maps the domain model to a response schema.
8. Exception handlers turn every error into the envelope.

## 5. Error handling

### Envelope

Every non-2xx response has this shape:

```json
{
  "error": {
    "code": "INSUFFICIENT_SEATS",
    "message": "Only 3 seats are available for this event.",
    "details": [{ "field": "tickets", "message": "..." }]
  }
}
```

`details` appears only on `VALIDATION_ERROR`. `code` values are stable and part of the
contract; `message` is for humans and may change.

### Mechanism

- `domain/errors.py` defines `DomainError(code: str, message: str)` and one subclass per
  rule (`InsufficientSeats`, `EventAlreadyStarted`, `NotBookingOwner`, ...).
  The domain does not know HTTP.
- `api/errors.py` holds **one table** mapping each code to a status, and registers
  handlers for:
  - `DomainError` → mapped status, envelope.
  - `RequestValidationError` → 422 `VALIDATION_ERROR` with `details` built from
    Pydantic's errors (field path joined with `.`).
  - Starlette `HTTPException` (unknown route, wrong method) → `NOT_FOUND` / `METHOD_NOT_ALLOWED`.
- Any other `Exception` → 500 `INTERNAL_ERROR` with a generic message, from
  `UnexpectedErrorMiddleware` in `api/errors.py`. The stack trace is logged (with the
  request id once X11 is built) and never returned. It's a middleware **inside** the CORS
  middleware, not a handler: Starlette runs an `Exception` handler outside every
  middleware, so its response would have no CORS header and the browser would hide the
  body from the SPA.
- Full code catalogue: [04-api-contract.md §2](04-api-contract.md#2-error-codes).

### Frontend

`api/client.ts` turns any non-2xx response into `ApiError { status, code, message, details }`.
Components switch on `code`, never on `message`. Form components map `details[].field`
onto react-hook-form field errors. A 401 `UNAUTHENTICATED` clears the token and
redirects to `/login?next=<path>`.

## 6. Frontend design

### Routes

| Path | Access | Screen | Requirements |
|---|---|---|---|
| `/login` | public | Login form | R4, R24 |
| `/register` | public | Registration form | R3, R24 |
| `/` | user | Events dashboard: search panel, event grid, pagination | R7, R8, R25, R26, X2 |
| `/bookings` | user | My Bookings | R18, R28 |
| `/admin/events` | admin | Table of upcoming events with Edit, Delete, Add seats. Started events aren't listed: they are read-only (A7) | R10, R17, R29 |
| `/admin/events/new` | admin | Event form | R6, R29 |
| `/admin/events/:id/edit` | admin | Event form, loaded via `GET /api/events/:id` | R9, R29, X10 |

`RequireAuth` redirects to `/login`. `RequireAdmin` uses `useMe()` (server role) and
shows a "Not allowed" page for non-admins. The server enforces roles regardless.

### Key components and states

| Component | Behaviour | Requirements |
|---|---|---|
| `SearchFilters` | Name, venue, category select, date from/to, min/max price (₹). Values live in the URL query string so results can be shared and survive refresh. Calls `/search` when any filter is set, else `/events`. While the form has an error, the results are hidden, because they would belong to an earlier search. | R26, A21 |
| `EventCard` | Name, category (text and stub colour), venue, local date and time with zone, price (₹ or "Free"), seats left. The stub turns grey when sold out or started. The event code is an admin detail: it shows in the admin screens, not here or in My Bookings. Cards in a row line up, with price and action pinned to the bottom. | R25, A16 |
| Book button | Disabled when `seats_available === 0` or `now >= starts_at` (re-evaluated every 30 s); its label becomes "Sold out" or "Started" and the reason is shown above the price. Opens `BookDialog`. | R27, A14 |
| `BookDialog` | Quantity stepper 1..seats left, live total. Sends a new `Idempotency-Key` per dialog. Submit disabled while pending. Maps `INSUFFICIENT_SEATS` / `EVENT_ALREADY_STARTED` to inline messages and refreshes the event. | R13, R14, R27, X5 |
| `MyBookingsPage` | Cards with snapshot details, tickets, total, status badge, booked-at. Cancel shown only when `can_cancel` is true. It can't be undone, so a dialog naming the event and the ticket count asks first. | R18, R28 |
| `EventForm` | react-hook-form + zod mirroring server rules. Server `details` mapped to fields; `EVENT_CODE_TAKEN` shown on the code field. Seats field only on create. | R6, R9, R12, R29 |
| `DeleteEventDialog` | Custom modal (no `window.confirm`). `EVENT_HAS_BOOKINGS` explained in place. | R10 |
| `AddSeatsDialog` | Integer 1–100 000. | R17 |
| `ServerWakingBanner` | `GET /api/health` on app load; after 2 s shows "Waking up the server, this can take up to a minute". Retries with backoff. | X6 |

### Visual design (R30)

- Mobile-first grid: 1 column under 640 px, 2 at `sm`, 3 at `lg`.
- Events and bookings look like printed tickets, with one stub colour per category
  ([ADR-0025](adr/0025-ticket-stock-visual-direction.md)).
- Loading skeletons for lists, empty states with a next action, toasts for success.
- On phones, text is at least 14 px and tap targets at least 44 px tall.
- Accessible: labelled inputs, focus-trapped dialogs, visible focus rings, colour
  contrast AA, buttons keep text labels (not icon-only).

## 7. Engineering process (R31–R41)

Where the process requirements live in the repository. They're verified by the
checklist in [07 §6](07-test-plan.md#6-process-and-delivery-checklist).

| Req | Where |
|---|---|
| R31 TDD | `test:` → `feat:` → `refactor:` commits ([07 §1](07-test-plan.md#1-tdd-commit-pattern-r31-r33-r34)); `backend/tests`, colocated frontend tests |
| R32 Clean code | Layers above; `ruff`, `mypy --strict`, ESLint, `tsc` in CI |
| R33, R34 Commits | Conventional Commits, `--cleanup=verbatim`, `Co-authored-by` trailer |
| R35 README | Root `README.md`: overview, local setup, screenshots, "My AI Usage" |
| R36 Test report | CI artifacts `reports/` (JUnit, coverage) and a summary in the README |
| R37 AI history | `prompts/`, raw exports only |
| R38–R40 Submission | Fresh repo (first commit 11 Dec 2026); private now, public or bundle on submission |
| R41 Deployment | Vercel and Render ([08](08-deployment.md)) |

## 8. Configuration

All configuration comes from environment variables, read once by `Settings`. Missing or
invalid values stop the app at startup. See [08-deployment.md §4](08-deployment.md#4-environment-variables).

---

## Questions a reviewer might ask

1. **Why repository Protocols if there is only one database?**
   They keep services free of Mongo types so the business rules read as plain code, and
   they make the composition root the single place that picks implementations. We stop
   there: no generic repository base class, no mappers layer.
2. **Your services know about transactions. Isn't that a persistence concern?**
   The *boundary* of a business operation is a business decision ("booking and seat
   change succeed or fail together"). The service says where it starts and ends; the
   Mongo details stay in `MongoUnitOfWork`.
3. **What happens if a service throws an unexpected exception?**
   The transaction aborts, `UnexpectedErrorMiddleware` logs the stack trace (with the request id once X11 is built),
   and the client gets a 500 `INTERNAL_ERROR` envelope with no internals.
4. **Why not raise `HTTPException` in services? It's less code.**
   It ties business rules to HTTP and spreads status codes across files. One mapping
   table means a code's status is decided once and tested once.
5. **How does the frontend avoid duplicating business rules?**
   It mirrors input validation for fast feedback, but anything stateful comes from the
   server: `can_cancel` is computed by the API, and sold-out/started states come from
   event data. The server is always the authority.
