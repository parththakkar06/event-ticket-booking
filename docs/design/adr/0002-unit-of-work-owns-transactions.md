# ADR-0002: Services own the transaction through a UnitOfWork port

- **Status:** Accepted, 11 Dec 2026
- **Covers:** D2, R42

## Context

Booking and cancelling must change `events` and `bookings` atomically. Someone has to decide where the transaction starts and ends.

## Options

1. **Service calls `await uow.run(work)` with a callback** (chosen)
2. A repository method `book_atomically()` doing both writes
3. Transaction-per-request middleware

## Decision

`UnitOfWork.run(work)` takes an async callback `work(tx)`. `MongoUnitOfWork` runs it with PyMongo's `session.with_transaction`, which retries the callback on transient errors. It is a callback, not an `async with` block, because a `with` block cannot be re-executed.

## Consequences

- The transaction boundary sits next to the business rule it protects.
- Callbacks may run more than once: no side effects outside the database inside them; capture `now` before; log after commit ([05 §2](../05-concurrency.md#2-transactions)).
- Reads that don't need a transaction don't pay for one.
