# Architecture Decision Records

One short record per significant decision. Status of all: **Accepted**, 11 Dec 2026 (0025: 12 Dec 2026).

| ADR | Decision | Covers |
|---|---|---|
| [0001](0001-layered-monolith.md) | Layered monolith with repository protocols | D1 |
| [0002](0002-unit-of-work-owns-transactions.md) | Services own the transaction through a UnitOfWork port | D2, R42 |
| [0003](0003-test-against-real-mongo.md) | Test persistence against a real replica set; no fake repositories | D3 |
| [0004](0004-conditional-atomic-updates.md) | Conditional atomic updates inside transactions | D4, X1, R43 |
| [0005](0005-refresh-booking-snapshots-on-event-update.md) | Refresh booking snapshots when an event is updated | D5, A6 |
| [0006](0006-jwt-bearer-in-local-storage.md) | Bearer JWT stored in localStorage | D6, A23 |
| [0007](0007-jwt-carries-only-user-id.md) | JWT carries only the user id; role read from the database; no refresh tokens | R45 |
| [0008](0008-argon2-via-pwdlib.md) | Argon2id via pwdlib | D7, A24 |
| [0009](0009-in-memory-rate-limiter.md) | Own in-memory sliding-window rate limiter | D8, R46 |
| [0010](0010-cold-start-ux-with-health-check.md) | Cold-start UX backed by a health check | D9, A26, X6 |
| [0011](0011-domain-errors-and-error-envelope.md) | Domain errors with stable codes and one error envelope | D10, A17 |
| [0012](0012-api-additions.md) | Three endpoints beyond the PDF | D11, X10 |
| [0013](0013-frontend-stack.md) | TanStack Query, React Router, react-hook-form and zod | D12 |
| [0014](0014-generated-api-types.md) | TypeScript API types generated from OpenAPI | D13, X9 |
| [0015](0015-compose-replica-set-everywhere.md) | One Docker Compose file with a single-node replica set everywhere | D14, X4 |
| [0016](0016-render-deploys-dockerfile.md) | Render deploys the same backend Dockerfile | D15 |
| [0017](0017-mongo-schema-validators.md) | Minimal MongoDB $jsonSchema validators (not built) | D16, X8 |
| [0018](0018-money-as-integer-paise.md) | Money as integer paise, INR only | A12 |
| [0019](0019-utc-time-and-upcoming-definition.md) | UTC everywhere; upcoming means starts_at > now | A13, A14, A15 |
| [0020](0020-admin-bootstrap-cli.md) | Admins created by a CLI script | A1 |
| [0021](0021-block-delete-with-confirmed-bookings.md) | Block deleting an event that has confirmed bookings | A6 |
| [0022](0022-seats-change-only-by-atomic-increments.md) | Seats change only through atomic increments | A8 |
| [0023](0023-optional-idempotency-key.md) | Optional Idempotency-Key on booking | A19, X5 |
| [0024](0024-offset-pagination.md) | Offset pagination with a page envelope | A22, X2 |
| [0025](0025-ticket-stock-visual-direction.md) | Ticket stock visual direction | R30, A25 |
