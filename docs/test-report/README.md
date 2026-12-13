# Test report

Both suites, run in full on 13 Dec 2026 at commit `48f75e9` (macOS, Python 3.12, Node 24,
MongoDB 8 as a single-node replica set from this repository's `docker-compose.yml`).

| Suite | Tests | Failed | Skipped | Statement coverage | Branch coverage |
|---|---|---|---|---|---|
| Backend (pytest) | 208 | 0 | 0 | 99.3 % (1061 of 1069) | 95.7 % (132 of 138) |
| Frontend (Vitest) | 193 | 0 | 0 | 98.9 % (528 of 534) | 97.6 % (285 of 292) |
| **Total** | **401** | **0** | **0** | | |

The targets were 90 % for the backend and 70 % for the frontend
([test plan §2](../design/07-test-plan.md#2-levels-and-tools)). Backend coverage leaves out
the command-line scripts in `app/scripts`, although both have integration tests. Frontend coverage
leaves out `main.tsx`, the test files and the generated API types.

## Files

| File | What it is |
|---|---|
| [backend-junit.xml](backend-junit.xml) | Every backend test with its result and time |
| [backend-coverage.txt](backend-coverage.txt) | Backend coverage, with the lines that no test reaches |
| [frontend-junit.xml](frontend-junit.xml) | Every frontend test with its result and time |
| [frontend-coverage.txt](frontend-coverage.txt) | Frontend coverage, with the lines that no test reaches |

The only edit to the JUnit files is that the computer's name was removed. CI runs the same suites
on every push and keeps the reports, including browsable HTML coverage, as artifacts of
[each run](https://github.com/parththakkar06/event-ticket-booking/actions).

## What is tested where

- **51 backend unit tests** cover the pure rules, the request schemas, tokens and the rate limiter.
- **157 backend integration tests** send HTTP requests to the app, which uses a real MongoDB. They
  include bookings that race each other for the last seats, double cancels, and failures injected
  halfway through a booking or a cancellation.
- **193 frontend tests** use the pages the way a person would, with the network mocked.

There is no automated browser test of the whole system.

## Run it again

```bash
docker compose up -d --wait mongo
```

```bash
(cd backend && uv run pytest --cov --cov-branch --cov-report=term --cov-report=html:reports/coverage --junitxml=reports/junit.xml)
```

```bash
(cd frontend && npm run test:coverage)
```
