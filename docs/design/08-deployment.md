# 08 · Deployment

![Deployment](diagrams/png/07-deployment.png)

*Source: [diagrams/07-deployment.drawio](diagrams/07-deployment.drawio)*

## 1. Overview

| Piece | Platform | Plan | Region |
|---|---|---|---|
| SPA | Vercel | Hobby | Global edge |
| API | Render web service (Docker) | Free | Singapore |
| Database | MongoDB Atlas | M0 (free, 3-node replica set) | AWS Mumbai (`ap-south-1`) |
| CI | GitHub Actions | Free | n/a |

Both Vercel and Render deploy from `main` through their Git integrations.

**Known trade-off: the API and the database are in different regions.** The Atlas cluster is
in Mumbai, and Render has no Mumbai region, so the API runs in Singapore, the closest one it
offers. Every database call crosses between them: about 80 ms per round trip, measured on
13 Dec 2026 as `/api/health` (one ping) against a request refused before it reaches the
database.

- Booking makes about five round trips in a row (load the user, look up the idempotency key,
  reserve seats, insert the booking, commit), so it takes about 0.4 s plus the visitor's own
  network time.
- The event document stays locked for about two of those trips, so simultaneous bookings for
  one popular event hit more write conflicts and retries. The result is still correct
  ([05 §3](05-concurrency.md#3-booking)), only slower.

For this project's traffic that's acceptable. The fix would be an M0 cluster in Singapore
and a new `MONGODB_URI`; no code changes. See [ADR-0016](adr/0016-render-deploys-dockerfile.md).

## 2. Local development (Docker Compose)

`docker-compose.yml` at the repo root:

| Service | Image | Notes |
|---|---|---|
| `mongo` | `mongo:8` | `command: --replSet rs0 --bind_ip_all`. The healthcheck runs `rs.initiate({_id: "rs0", members: [{_id: 0, host: "mongo:27017"}]})` if not yet initiated and reports healthy once the node is primary. Port 27017 published. Named volume for data |
| `api` | built from `backend/Dockerfile` | `depends_on: mongo (service_healthy)`. Port 8000. Env from `backend/.env` |

Connection strings use `directConnection=true`, so the driver talks to the single node
without resolving the replica set's member host name. That works from both the host
machine and the `api` container:

- from the host (tests, `uv run`): `mongodb://localhost:27017/?directConnection=true`
- from the `api` container: `mongodb://mongo:27017/?directConnection=true`

Transactions work over a direct connection to the primary.

The frontend runs on the host with `npm run dev` (Vite, port 5173), since hot reload is
faster outside Docker.

```bash
docker compose up -d --wait mongo        # database only, for tests
docker compose up --build                # database and API
cd frontend && npm install && npm run dev
```

## 3. MongoDB Atlas

1. Create an M0 cluster on AWS. Ours is in Mumbai; Singapore would be closer to the API (§1).
2. **Database user:** `event_booking_app`, password from a generator (≥ 32 chars),
   role `readWrite` on database `event_booking` only.
3. **Network access:** `0.0.0.0/0`. Render's free tier has no static outbound IPs.
   **Known risk:** anyone can reach the database's login, so only TLS and the database
   user's password protect it. That's why the password is long and random and the user can
   touch one database only. See also [06 §4](06-security.md#4-secrets-and-configuration).
4. Copy the `mongodb+srv://` connection string into Render's `MONGODB_URI`.
5. Indexes are created by the API on startup (`ensure_indexes()`,
   idempotent). There are no migrations.
6. Create the first admin from your machine:

   ```bash
   cd backend
   printf 'Atlas connection string: '; read -rs MONGODB_URI; export MONGODB_URI
   uv run python -m app.scripts.create_admin --email you@example.com
   unset MONGODB_URI
   ```

   `read -s` keeps the connection string off the screen and out of the shell's history.
   The script prompts for name and password (hidden input) and creates the user as admin, or
   promotes the existing user with that email.

M0 has no automated backups. Before the review, take one manual `mongodump`.

## 4. Environment variables

### API (Render, local `backend/.env`)

| Variable | Example | Required | Notes |
|---|---|---|---|
| `MONGODB_URI` | `mongodb+srv://...` | yes | Secret |
| `MONGODB_DB` | `event_booking` | no | Default `event_booking` |
| `JWT_SECRET` | 48+ random URL-safe chars | yes | Secret; ≥ 32 bytes enforced at startup. Render generates it, so nobody sees or copies it |
| `JWT_EXPIRES_MINUTES` | `60` | no | Default 60 |
| `CORS_ORIGINS` | `https://event-ticket-booking-eight-xi.vercel.app` | yes | Comma-separated exact origins. In production only the SPA's; locally `http://localhost:5173` |
| `TRUST_PROXY_HEADERS` | `true` on Render, `false` locally | no | Rate-limit key from `CF-Connecting-IP` ([06 §5](06-security.md#5-rate-limiting)) |
| `LOG_LEVEL` | `INFO` | no | |
| `PORT` | set by Render | no | Default 8000 |

### SPA (Vercel, local `frontend/.env`)

| Variable | Example | Notes |
|---|---|---|
| `VITE_API_BASE_URL` | `https://event-booking-api-nhwz.onrender.com` | Public; baked in at build time |

Both apps ship a `.env.example` with every variable and dummy values.

## 5. Render (API)

`render.yaml` blueprint at the repo root:

```yaml
services:
  - type: web
    name: event-booking-api
    runtime: docker
    plan: free
    region: singapore
    rootDir: backend
    dockerfilePath: ./Dockerfile
    healthCheckPath: /api/health
    autoDeployTrigger: checksPass   # deploy only after GitHub checks pass
    envVars:
      - key: MONGODB_URI
        sync: false                 # entered in the dashboard, never in git
      - key: JWT_SECRET
        generateValue: true         # Render creates 256 random bits once and keeps them
      - key: CORS_ORIGINS
        sync: false
      - key: TRUST_PROXY_HEADERS
        value: "true"
```

**Order of the first deploy.** Each side needs the other's URL, so: Render first, with
`CORS_ORIGINS` set to `http://localhost:5173` for the moment; then Vercel, with Render's URL
in `VITE_API_BASE_URL` and in the CSP; then `CORS_ORIGINS` on Render becomes the Vercel URL,
which redeploys the API.

`backend/Dockerfile` (the same image runs locally):

- `python:3.12-slim`; install `uv`; `uv sync --frozen --no-dev`.
- Copy `app/`; run as a non-root user.
- `CMD uvicorn --factory app.main:create_app_from_environment --host 0.0.0.0 --port ${PORT:-8000} --no-proxy-headers`.
  The flag is explicit because uvicorn's default is on for loopback peers (see [06 §5](06-security.md#5-rate-limiting)).
- `create_app(settings)` takes its `Settings` as a required argument and nothing reads the
  environment at import time, so tests pass their own settings and `CORSMiddleware` gets
  `settings.cors_origins` when the app is built. `--factory` calls the factory with no
  arguments, so uvicorn runs `create_app_from_environment()`, which builds `Settings()` and
  calls `create_app`.

Startup: build settings when the process starts (fails fast) → FastAPI lifespan: connect →
`ping` → `ensure_indexes()`.
If Atlas is unreachable the deploy fails its health check and Render keeps the previous
version live.

**Free tier behaviour:** the service sleeps after about 15 minutes idle; the next request
waits about 50 s while it starts. The SPA's waking banner handles it (X6).

## 6. Vercel (SPA) and CI

### Vercel

- Project root: `frontend/`; framework preset Vite; build `npm run build`; output `dist`.
- Env: `VITE_API_BASE_URL` for Production.
- `frontend/vercel.json`:
  - rewrite `/(.*)` → `/index.html` so deep links like `/bookings` work;
  - security headers and CSP from [06 §3](06-security.md#3-browser-facing-headers).
- Preview deployments build, but their origins aren't in `CORS_ORIGINS`, so they can't
  call the production API. Accepted.

### CI (`.github/workflows/ci.yml`), on push and pull request to `main`

| Job | Steps |
|---|---|
| `backend` | checkout → `docker compose up -d --wait mongo` → set up `uv` → `uv sync` → `ruff check` → `ruff format --check` → `mypy --strict app` → `pytest` with coverage and JUnit → export `openapi.json` → upload `reports/` and `openapi.json` |
| `frontend` (needs `backend`) | checkout → `npm ci` → ESLint → `tsc --noEmit` → **drift check:** regenerate `src/api/schema.d.ts` from the `openapi.json` artifact and `git diff --exit-code` (X9) → Vitest with coverage and JUnit → `vite build` → upload reports |

Render waits for these checks (`autoDeployTrigger: checksPass`). Vercel deploys on push;
a broken frontend build fails the Vercel deploy too, so it never goes live.

## 7. Post-deploy checklist

Run after the first deploy and before submitting.

| # | Check | Expected |
|---|---|---|
| 1 | `curl https://<api>/api/health` | 200 `{"status":"ok"}` |
| 2 | Atlas → Collections → Indexes | All indexes from [03](03-data-model.md) present |
| 3 | Register, log in, see events (SPA) | Works; token in `localStorage` |
| 4 | Admin: create, edit, add seats, delete an event | Works; errors shown in place |
| 5 | Book, then cancel; check seats | Seats go down then back up |
| 6 | Request from another origin (`curl -H 'Origin: https://evil.example' -I`) | No `Access-Control-Allow-Origin` header |
| 7 | `curl -sI https://<spa>` | CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` present |
| 8 | **Proxy header check:** 6 logins in a minute, each with a different forged `X-Forwarded-For: 1.2.3.N`, then one from another network | 6th returns 429 and the other network gets 401. Render's log says `key from cf-connecting-ip`, with the hash of your own public IP: `curl -4 -s https://ifconfig.me/ip \| shasum -a 256 \| cut -c1-16`. `fallback` means Cloudflare's header is missing and visitors share a limit: fix the key source before submitting |
| 9 | Leave idle 20 min, reload SPA | Waking banner, then the app |
| 10 | Browser console on every page | No CSP violations, no errors |

## 8. Operating it

| Concern | Approach |
|---|---|
| Logs | Render log stream; 500s include the stack trace |
| Health | Render's health check on `/api/health`; Atlas cluster metrics |
| Rollback (API) | Render dashboard → previous deploy → Rollback |
| Rollback (SPA) | Vercel → previous deployment → Instant Rollback |
| Data changes | Additive only (new optional fields, new indexes), so any deployed version can run against the current data |
| Secrets rotation | Change in Render → redeploy. Rotating `JWT_SECRET` logs everyone out (acceptable) |
| Alerts | None on the free tiers; checked by hand during the review window |

---

## Questions a reviewer might ask

1. **What happens if Atlas is down when Render deploys?**
   Startup pings the database and fails, the health check never passes, and Render keeps
   the previous version serving. Users see the waking banner, then an error state.
2. **How do you roll back a bad release?**
   One click on each platform. We never make breaking data changes, so an older API
   version still works with the current data.
3. **Why Docker on Render instead of the native Python runtime?**
   The same image runs locally, in CI's compose and in production, so "works on my
   machine" covers production too. The cost is slower builds.
4. **Why is Atlas open to `0.0.0.0/0`? Isn't that dangerous?**
   It's forced by Render's free tier having no static IPs. The database still needs a
   long random password over TLS, and the user can only touch one database. With static
   IPs I'd allow-list them.
5. **How does a reviewer avoid the 50-second cold start?**
   They'll see a clear "waking up" state instead of a broken page. During the review
   window I can also ping the API to keep it warm.
