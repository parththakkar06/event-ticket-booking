# Event Ticket Booking System

A full-stack app for finding events and booking tickets, built test-first for the Incubyte TDD
kata. The backend is FastAPI with MongoDB, and the frontend is a React single-page app.

| | |
|---|---|
| **Live app** | https://event-ticket-booking-eight-xi.vercel.app |
| **Live API docs** | https://event-booking-api-nhwz.onrender.com/docs |
| **CI** | [![CI](https://github.com/parththakkar06/event-ticket-booking/actions/workflows/ci.yml/badge.svg)](https://github.com/parththakkar06/event-ticket-booking/actions/workflows/ci.yml) |

The API runs on a free plan that sleeps when nobody uses it, so **the first request can take
about a minute**. The app shows a "waking up" message while it waits. Register with any email to
try it; new accounts are ordinary users, not admins.

**Contents:** [What it does](#what-it-does) · [Screenshots](#screenshots) ·
[Run it locally](#run-it-locally) · [Architecture](#architecture) · [API](#api) ·
[Test report](#test-report) · [My AI Usage](#my-ai-usage) ·
[Known limitations](#known-limitations) · [Future work](#future-work)

## What it does

**Everyone with an account** can:

- see the upcoming events, and search them by name, venue, category, date range and price range
- book one or more tickets, with the button disabled once an event is sold out or has started
- see their bookings, and cancel one until its event starts, which returns the seats

**Admins** can also add, edit and delete events, and add seats.

The hard part of a booking system is staying correct when people compete for the same seats:

- **No overselling.** Seats are taken by one conditional database update that only succeeds if
  enough seats are left and the event hasn't started.
- **No half-finished bookings.** The seats and the booking change in one MongoDB transaction, so
  if either step fails, neither happens.
- **No double refunds.** Two cancellations at the same moment return the seats once.
- **No double bookings from a retry.** The app sends an idempotency key, so the same request sent
  twice makes one booking.

## Screenshots

All taken from the local app with the sample events.

### Upcoming events

Each event is drawn as a ticket, and its stub takes the category's colour. A sold-out event
turns grey and says why it can't be booked.

| Desktop | Phone |
|---|---|
| <img src="docs/screenshots/events-desktop.png" alt="Upcoming events on a desktop: search filters above six event tickets, one of them sold out" width="640"> | <img src="docs/screenshots/events-phone.png" alt="Upcoming events on a phone, one ticket per row" width="220"> |

### Booking tickets

| Desktop | Phone |
|---|---|
| <img src="docs/screenshots/book-desktop.png" alt="Booking dialog on a desktop with two tickets chosen and the total price" width="640"> | <img src="docs/screenshots/book-phone.png" alt="Booking dialog on a phone" width="220"> |

### My bookings

A cancelled booking has its stub torn off.

| Desktop | Phone |
|---|---|
| <img src="docs/screenshots/bookings-desktop.png" alt="My bookings on a desktop: two confirmed bookings and a cancelled one" width="640"> | <img src="docs/screenshots/bookings-phone.png" alt="My bookings on a phone" width="220"> |

### Managing events (admins)

| Desktop | Phone |
|---|---|
| <img src="docs/screenshots/admin-events-desktop.png" alt="Manage events on a desktop: a table with edit, add seats and delete buttons" width="640"> | <img src="docs/screenshots/admin-events-phone.png" alt="Manage events on a phone, one card per event" width="220"> |
| <img src="docs/screenshots/admin-new-event-desktop.png" alt="Add an event form on a desktop" width="640"> | <img src="docs/screenshots/admin-new-event-phone.png" alt="Add an event form on a phone" width="220"> |

### Logging in

| Desktop | Phone |
|---|---|
| <img src="docs/screenshots/login-desktop.png" alt="Login page on a desktop" width="640"> | <img src="docs/screenshots/login-phone.png" alt="Login page on a phone" width="220"> |

## Run it locally

You need [Docker](https://docs.docker.com/get-docker/) (with Compose),
[uv](https://docs.astral.sh/uv/getting-started/installation/) and
[Node.js 24](https://nodejs.org/) or newer. uv installs the right Python (3.12) by itself.

Each block below starts in the repository's root folder.

### 1. Get the code

```bash
git clone https://github.com/parththakkar06/event-ticket-booking.git
cd event-ticket-booking
```

### 2. Start the database and the API

Create the API's settings file:

```bash
cp backend/.env.example backend/.env
```

Open `backend/.env` and replace the value of `JWT_SECRET` with the output of this command. The
other values are ready for local use.

```bash
python3 -c "import secrets; print(secrets.token_urlsafe(48))"
```

Then start both containers:

```bash
docker compose up --build --wait
```

The API is now at http://localhost:8000, with interactive docs at http://localhost:8000/docs.
MongoDB runs as a single-node replica set, because transactions need one.

<details>
<summary>Run the API without Docker, with automatic reload</summary>

```bash
docker compose stop api
docker compose up -d --wait mongo
cd backend
uv sync
uv run uvicorn --factory app.main:create_app_from_environment --reload --no-proxy-headers
```

</details>

### 3. Start the frontend

```bash
cp frontend/.env.example frontend/.env
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173. The API only accepts requests from this exact address, so the port
matters.

### 4. Create an admin and add sample events

Nobody can register as an admin. A script creates one, or promotes an account that already
exists. It asks for a name and password if the email is new:

```bash
cd backend
uv sync
uv run python -m app.scripts.create_admin --email you@example.com
```

Then add six sample events through the running API. This asks for the admin's password, and
skips events that already exist:

```bash
cd backend
uv run python -m app.scripts.seed_events --email you@example.com
```

### 5. Run the tests and checks

The backend tests need the database container from step 2. They use a database of their own and
delete it afterwards.

```bash
cd backend
uv run pytest
uv run ruff check .
uv run ruff format --check .
uv run mypy app
```

```bash
cd frontend
npm test
npm run lint
npm run format:check
npm run typecheck
```

## Architecture

![System context: the browser app on Vercel calls the API on Render, which uses MongoDB Atlas](docs/design/diagrams/png/01-system-context.png)

| Part | Built with | Hosted on |
|---|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router, react-hook-form, zod | Vercel |
| API | Python 3.12, FastAPI, PyMongo (async), PyJWT, Argon2 through pwdlib | Render (Docker) |
| Database | MongoDB 8 locally, with transactions | MongoDB Atlas |

The backend is one service in four layers, and the dependencies point inwards:

```
api ──► services ──► domain ◄── infrastructure
```

- **api** handles HTTP: reading input, authentication, status codes.
- **services** hold one method per use case and own the transaction.
- **domain** holds the models, the pure rules and the interfaces. It imports nothing from the app.
- **infrastructure** implements those interfaces with MongoDB, Argon2 and JWT.

The design was written before the code and kept up to date with it:

| Document | What it covers |
|---|---|
| [01 Requirements](docs/design/01-requirements.md) | Every requirement with an ID, decisions on unclear points, what was cut |
| [02 Architecture](docs/design/02-architecture.md) | Layers, folders, frontend design |
| [03 Data model](docs/design/03-data-model.md) | Collections and indexes |
| [04 API contract](docs/design/04-api-contract.md) | Every endpoint and error code |
| [05 Concurrency](docs/design/05-concurrency.md) | How bookings stay correct under parallel requests |
| [06 Security](docs/design/06-security.md) | Passwords, tokens, CORS, CSP, rate limits |
| [07 Test plan](docs/design/07-test-plan.md) | What is tested, at which level, and why |
| [08 Deployment](docs/design/08-deployment.md) | Hosting, settings, the post-deploy checklist |
| [Decision records](docs/design/adr/README.md) | 25 short records of the choices and their alternatives |

## API

Errors always look the same: `{ "error": { "code", "message", "details"? } }`, with a stable code.

| Method and path | Who | What |
|---|---|---|
| `POST /api/auth/register` | anyone | Create an account and get a token |
| `POST /api/auth/login` | anyone | Get a token |
| `GET /api/auth/me` | logged in | The current user |
| `GET /api/events` | logged in | Upcoming events, in pages |
| `GET /api/events/search` | logged in | Filter by name, venue, category, dates and price |
| `GET /api/events/:id` | logged in | One event |
| `POST /api/events` | admin | Add an event |
| `PUT /api/events/:id` | admin | Edit an event |
| `DELETE /api/events/:id` | admin | Delete an event without confirmed bookings |
| `POST /api/events/:id/add-seats` | admin | Add seats |
| `POST /api/events/:id/book` | logged in | Book tickets |
| `GET /api/bookings/me` | logged in | Your own bookings |
| `POST /api/bookings/:id/cancel` | the person who booked | Cancel before the event starts |
| `GET /api/health` | anyone | Whether the API can reach its database |

## Test report

Full run on 13 Dec 2026, every test passing:

| Suite | Tests | Failed | Statement coverage | Branch coverage |
|---|---|---|---|---|
| Backend (pytest) | 208 | 0 | 99.3 % | 95.7 % |
| Frontend (Vitest) | 193 | 0 | 98.9 % | 97.6 % |

The [test report folder](docs/test-report/README.md) has the result of every test and the lines
that no test reaches. CI repeats both suites on every push, along with linting, type checks and
a build.

The backend's integration tests use a real MongoDB and no fake repositories. The bugs that matter
here are races and half-finished writes, and a fake would hide them. So there are tests where
parallel requests compete for the last seats, and tests where the database fails halfway through
a booking.

The red-green-refactor history is in the commits. A `test:` commit adds a failing test, and the
`feat:` or `fix:` commit after it makes the test pass:

```bash
git log --oneline --reverse
```

## My AI Usage

### Tools

| Tool | What I used it for |
|---|---|
| **Claude Code** (Anthropic's Claude) | Pair programmer for the whole project: design documents, tests, code, styling, deployment and this README |
| **Claude chat** | Planning the work before and between sessions, and QA: reviewing results and turning what I found into clear instructions |
| **[unslop](https://github.com/heydamir/unslop)**, a design skill for Claude Code by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), CC BY 4.0 | Setting the visual direction, so the app wouldn't look like a generic AI-made page |

### How I used them

- **Design first.** Claude Code and I worked through the requirements and wrote the design
  documents before any code. They were the source of truth. If one turned out to be wrong, Claude
  had to stop and tell me, and the design changed in its own commit.
- **One small step at a time.** Claude Code wrote a failing test, committed it, then wrote the code
  that made it pass. A commit script ran the checks and the full suite, so a "red" commit really
  failed and a "green" one really passed.
- **My approval between phases.** Claude stopped at the end of each phase to show the commits, the
  test results and what I should understand. Nothing continued until I agreed. New dependencies
  and cut features also needed my yes.
- **Design direction.** With unslop we chose the printed-ticket look: coloured stubs, a torn stub
  for a cancelled booking, and no stock images or gradients.
- **Secrets stayed with me.** I typed the passwords and the database connection string myself, so
  they never went into a chat.

Claude Code wrote nearly all of the code and text in this repository, under my direction and
review. Every commit it helped with says so in a `Co-authored-by` line. The session exports belong
in [`prompts/`](prompts/).

### Reflection

**What worked.** The biggest gain was being able to afford a strict process. Writing the test
first, recording decisions and testing real race conditions takes time that a weekend project
usually doesn't have. The tests also kept the AI honest, because "it works" had to be shown.

**What went wrong.** Passing tests didn't mean the app was right. The clearest example is the
login limit. It was designed around how we believed Render passes on a visitor's address, and
every test passed. On the live site it didn't stop repeated logins, because the address it read
belonged to Render's own load balancers, and visitors could have shared one limit. Only a check on
the live site showed that. The tests had the same wrong assumption as the code, since the AI wrote
both. We corrected the design, then the test, then the code.

**What it cost.** AI makes it easy to produce more than you can read carefully. This repository has
many commits and long design documents for its size, and reviewing them took real effort. Small
steps and stops between phases were what kept it manageable.

**What I would do differently.** I would deploy a thin version on the first day. The problems that
tests couldn't find were all about the real hosting environment, and I met them at the end.

## Known limitations

- **Slow first request.** Render's free plan puts the API to sleep after about 15 minutes without
  visitors, and waking it takes up to about a minute.
- **The API and the database are in different regions.** The database is in Mumbai. Render has no
  region there, so the API runs in Singapore. Each database call takes about 80 ms, and a booking
  makes about five, so it takes around 0.4 seconds plus the visitor's own network time. A
  database in Singapore would fix this without code changes.
- **The API docs are public.** `/docs` is open on purpose, so that reviewers can read and try the
  API. The endpoints still check the token and the role.
- **The database accepts connections from any address**, because Render's free plan has no fixed
  ones. A long random password, TLS and a user limited to one database protect it.
- **The login limit is kept in memory.** It allows 5 logins and 3 registrations per minute from one
  address, resets on a restart and assumes a single API instance.
- **The login token is in `localStorage`**, where injected script could read it. A strict Content
  Security Policy and a 60-minute lifetime lower the risk. There are no refresh tokens, so people
  log in again after an hour.
- **No automated browser test.** The two suites cover each side, and the whole system was only
  checked by hand.

## Future work

- **Seat holds for a payment step.** There are no payments yet. A hold would be a booking with the
  status `held` and an `expires_at` time in MongoDB, so seats are reserved while someone pays and
  come back if they don't.
- **Planned extras that weren't built:**
  - a request ID on every response and log line
  - MongoDB schema validators, as a second guard behind the conditional updates
  - a CI check that the frontend's generated API types still match the API
- **Token in an httpOnly cookie**, with the API on the same origin and CSRF protection.
- **A shared store for the login limit**, such as Redis, before running more than one API instance.
- **An automated browser test** of registering, booking and cancelling.
- **API and database in the same region.**
