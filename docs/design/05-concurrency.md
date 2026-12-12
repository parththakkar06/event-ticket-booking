# 05 · Concurrency and consistency

How booking, cancelling, adding seats, updating and deleting stay correct under parallel
requests and partial failures.

## 1. Invariants

| # | Invariant | Guarded by |
|---|---|---|
| I1 | `seats_available ≥ 0`, always (no overselling) | Conditional `$inc` filter; `$jsonSchema` validator as backstop |
| I2 | For every event: initial seats + seats added − tickets in confirmed bookings = `seats_available` | Book and cancel change both sides in one transaction |
| I3 | A booking is cancelled at most once; its tickets return at most once | Conditional `confirmed → cancelled` update |
| I4 | No booking or cancel after `starts_at` | `starts_at > now` inside the conditional filters |
| I5 | No confirmed booking points at a deleted event | Delete runs in a transaction that conflicts with any concurrent booking |
| I6 | Event codes and emails are unique | Unique indexes, never check-then-insert |

## 2. Transactions

### How they run

```python
class UnitOfWork(Protocol):
    async def run(self, work: Callable[[Tx], Awaitable[T]]) -> T: ...
```

`MongoUnitOfWork.run` starts a session and calls
`session.with_transaction(work, read_concern=snapshot, write_concern=majority, read_preference=primary)`.

- Every repository method that takes part receives `tx` and passes its session to PyMongo.
- `with_transaction` **retries the whole callback** on `TransientTransactionError`
  (for example a write conflict with a concurrent transaction) and retries the commit on
  `UnknownTransactionCommitResult`, for up to 120 seconds.
- Any other exception raised inside the callback, including our `DomainError`s, aborts
  the transaction and propagates. Nothing the callback wrote becomes visible.

### Rules for code inside a transaction callback

The callback can run several times, so it must be safe to repeat.

1. **No side effects outside the database.** No logging of success, no metrics, no HTTP
   calls, no emails, no changes to in-memory state such as caches or the rate limiter.
2. **Capture `now` once, before the transaction.** Every retry then uses the same
   instant, so a retry can't change which rule applies.
3. **Build new documents inside the callback** from what the callback just read, so a
   retry never reuses stale data.
4. **Log after commit.** The service logs "booking created" only after `run()` returns.
5. **Raise to abort.** A rule failure inside the callback raises a `DomainError`; the
   transaction aborts and nothing is written.

### Atlas and local support

Transactions need a replica set. Atlas M0 is a three-node replica set. Locally and in CI
we run `mongo:8` as a single-node replica set (`--replSet rs0`), see
[08 §2](08-deployment.md#2-local-development-docker-compose). Test T002 fails fast if transactions are unavailable.

## 3. Booking

![Book tickets sequence](diagrams/png/05-seq-book.png)

*Source: [diagrams/05-seq-book.drawio](diagrams/05-seq-book.drawio)*

```python
async def book(user, event_id, tickets, idempotency_key=None):
    now = clock.now()                                           # rule 2
    if idempotency_key:
        existing = await bookings.find_by_key(user.id, idempotency_key)
        if existing:
            return replay(existing, event_id, tickets)         # 200 or IDEMPOTENCY_KEY_REUSED

    async def work(tx):
        event = await events.reserve_seats(event_id, tickets, now, tx)
        # find_one_and_update(
        #   {_id: event_id, seats_available: {$gte: tickets}, starts_at: {$gt: now}},
        #   {$inc: {seats_available: -tickets}, $set: {updated_at: now}},
        #   return_document=AFTER)
        if event is None:
            raise ReservationRejected()                        # aborts; nothing written
        booking = Booking.confirmed(user.id, event, tickets, now, idempotency_key)
        await bookings.insert(booking, tx)                     # may raise DuplicateIdempotencyKey
        return booking

    try:
        booking = await uow.run(work)
    except ReservationRejected:
        if idempotency_key:                                    # did this same request win?
            existing = await bookings.find_by_key(user.id, idempotency_key)
            if existing:
                return replay(existing, event_id, tickets)
        raise await explain_rejection(event_id, tickets, now)  # see below
    except DuplicateIdempotencyKey:
        existing = await bookings.find_by_key(user.id, idempotency_key)
        return replay(existing, event_id, tickets)
    log.info("booking.created", ...)                           # rule 4
    return created(booking)
```

**Why it can't oversell.** The check (`seats_available ≥ tickets`) and the change
(`$inc: -tickets`) are one atomic operation on one document. Two requests racing for the
last seats can't both match: the second sees the decremented value, or hits a write
conflict and retries, then sees it.

**Why seats and bookings can't disagree (R42).** The decrement and the insert commit
together. If the insert fails (validator, network, crash), the decrement is rolled back.

**Explaining a rejection.** When the filter matches nothing, one follow-up read of the
event decides the error, in this order:

1. No event → 404 `EVENT_NOT_FOUND`.
2. `starts_at ≤ now` → 409 `EVENT_ALREADY_STARTED`.
3. Otherwise → 409 `INSUFFICIENT_SEATS`, with the seats available at that moment.

The read happens after the transaction, so seats may have changed in between (a cancel
may have freed some). We still report `INSUFFICIENT_SEATS`: it was true when the request
was decided, and the client can simply try again. We don't retry automatically; that
would hide behaviour that tests should pin down.

## 4. Cancelling

![Cancel booking sequence](diagrams/png/06-seq-cancel.png)

*Source: [diagrams/06-seq-cancel.drawio](diagrams/06-seq-cancel.drawio)*

```python
async def cancel(user, booking_id):
    now = clock.now()

    async def work(tx):
        booking = await bookings.mark_cancelled(booking_id, user.id, now, tx)
        # find_one_and_update(
        #   {_id: booking_id, user_id: user.id, status: "confirmed"},
        #   {$set: {status: "cancelled", cancelled_at: now}},
        #   return_document=AFTER)
        if booking is None:
            raise CancelRejected()
        returned = await events.return_seats(booking.event_id, booking.tickets, now, tx)
        # update_one({_id: event_id, starts_at: {$gt: now}},
        #            {$inc: {seats_available: +tickets}, $set: {updated_at: now}})
        if not returned:
            raise EventAlreadyStarted()                        # aborts: booking stays confirmed
        return booking

    try:
        booking = await uow.run(work)
    except CancelRejected:
        raise await explain_cancel_rejection(booking_id, user.id)
    log.info("booking.cancelled", ...)
    return booking
```

**Why seats come back once (R43).** The status change is conditional on
`status: "confirmed"`. Of two concurrent cancels, only one can match; the other either
sees `cancelled` or hits a write conflict, retries, and then sees `cancelled`.

**Why the seat return checks the live event (R20, D5).** The rule uses the event
document inside the transaction, never the booking's snapshot. If the event has started,
we raise and the whole transaction aborts, so the booking stays `confirmed` and seats
stay unchanged.

**Explaining a rejection.** One follow-up read of the booking, in this order:

1. No booking → 404 `BOOKING_NOT_FOUND`.
2. `user_id ≠ caller` → 403 `NOT_BOOKING_OWNER`.
3. `status == cancelled` → 409 `BOOKING_ALREADY_CANCELLED`.

This classification is exact: owner never changes, bookings are never deleted, and
`cancelled` never goes back to `confirmed`, so the committed state we read is at least as
new as the snapshot the transaction saw. `EVENT_ALREADY_STARTED` (409) is raised directly
inside the transaction and needs no follow-up read.

A confirmed booking's event always exists (I5). If `return_seats` ever found no event,
that's a broken invariant: we raise, the transaction aborts, and the client gets 500
`INTERNAL_ERROR` with the details logged.

## 5. Idempotent booking (X5)

- The client may send `Idempotency-Key`. Without it, nothing changes.
- **Fast path:** before the transaction, look up `(user_id, key)`. If found, replay.
- **Race path:** two requests with the same key both miss the fast path. Both
  transactions insert a booking with the same `(user_id, idempotency_key)`. The partial
  unique index lets only one commit. The other gets a write conflict (retried) or a
  `DuplicateKeyError` (not transient), aborts, so **its seat decrement is rolled back**,
  then replays the winner's booking.
- **Race for the last seats:** if the winner took the last seats, the other request never
  reaches its insert: `reserve_seats` matches nothing. So before any rejection is
  explained, the key is looked up once more, outside the aborted transaction, and a
  booking found there is replayed. Without this, the client would be told there are no
  seats for a booking it already has (T147).
- **Replay:** same `event_id` and `tickets` → 200 with the original booking. Different →
  409 `IDEMPOTENCY_KEY_REUSED`.
- Keys are scoped per user, so one user can't collide with another's keys.

## 6. Delete and update vs book

### Delete (A6, I5)

```python
async def work(tx):
    if await bookings.has_confirmed_for_event(event_id, tx):
        raise EventHasBookings()
    if not await events.delete(event_id, tx):
        raise EventNotFound()
```

A transaction alone doesn't stop this race: snapshot isolation lets two transactions
each read a consistent past and both commit (write skew). It's safe here because **both
operations write the same event document**:

| Interleaving | Outcome |
|---|---|
| Booking commits first | Delete's read or write sees the change → write conflict → retry → finds the booking → 409 `EVENT_HAS_BOOKINGS` |
| Delete commits first | Booking's `reserve_seats` matches no document → 404 `EVENT_NOT_FOUND` |
| Both in flight | The second writer to the event document gets a write conflict and retries, then follows one of the rows above |

So I5 holds without locks. If someone later changed booking to stop writing the event
document, this guarantee would break; T143 pins it, deterministically (§9).

### Update (A7, D5)

`PUT` runs `update_one({_id, starts_at: {$gt: now}}, {$set: ...})` and, in the same
transaction, `update_many({event_id}, {$set: {event: snapshot}})` on bookings.

- A booking in flight writes the same event document, so the two serialise. Either
  the booking commits first and the `update_many` includes it, or the update commits
  first and the booking's `find_one_and_update` returns the new event, from which its
  snapshot is built.
- A taken code raises `DuplicateKeyError` from the unique index → 409 `EVENT_CODE_TAKEN`;
  the transaction aborts, so no snapshots change.
- `update_one` matching nothing → follow-up read: missing → 404, started → 409.

## 7. Add seats

`update_one({_id, starts_at: {$gt: now}}, {$inc: {seats_available: +n}})`. A single-document
atomic operation, so no transaction is needed. `$inc` commutes with booking's `$inc`, so
parallel add-seats and bookings always sum correctly (T142). Matching nothing → follow-up
read: 404 or 409.

## 8. Failure cases

| Failure | What happens | Client sees |
|---|---|---|
| Two bookings race for the last seat | One matches; the other matches nothing | 201 and 409 `INSUFFICIENT_SEATS` |
| Write conflict between transactions | `with_transaction` retries the callback | Normal result, slightly slower |
| Insert fails after the seat decrement (validator, bug) | Transaction aborts; decrement rolled back | 500 `INTERNAL_ERROR`; seats unchanged (T098) |
| Seat return fails after marking cancelled | Transaction aborts; booking stays confirmed | 409 or 500; data unchanged (T125) |
| API process crashes mid-transaction | Never committed; server aborts it after `transactionLifetimeLimitSeconds` (60 s) | Connection error; data unchanged |
| Network drops during commit | `UnknownTransactionCommitResult`; commit retried (commit is idempotent) | Normal result |
| Two requests with one key race for the last seats | The second reserves nothing, looks the key up again and replays | 201 and 200 with the same booking (T147) |
| Server committed, response lost, client retries **without** a key | A second booking is created | Two bookings (documented; the UI always sends a key) |
| Same, **with** a key | Replay | 200 with the original booking |
| Atlas primary failover | Transient errors retried; retryable writes on | Normal result or 500 after 120 s |
| Two admins create the same code | Unique index lets one win | 201 and 409 `EVENT_CODE_TAKEN` |

## 9. How we test it

All against a real single-node replica set (no fakes; [ADR-0003](adr/0003-test-against-real-mongo.md)).

| Test | Scenario | Assertion |
|---|---|---|
| T140 | 50 parallel 1-ticket bookings on a 10-seat event (`asyncio.gather` over `httpx.AsyncClient`) | Exactly 10 × 201, 40 × 409; seats 0; 10 confirmed bookings |
| T141 | 10 parallel cancels of one booking | Exactly 1 × 200; seats returned once |
| T142 | 20 bookings and 5 add-seats in parallel | Final seats = initial + added − booked |
| T143 | Delete paused by a barrier after its bookings check; a booking commits; delete released | Delete 409 `EVENT_HAS_BOOKINGS`; booking 201; event still present. Same result every run |
| T147 | A booking paused by a barrier after its key lookup; the same request commits and takes the last seats; the first released | 201 and 200 with the same booking; seats 0; one booking. Same result every run |
| T098 | Booking repository wrapper raises after `reserve_seats` | Seats unchanged, no booking |
| T125 | Event repository wrapper raises in `return_seats` | Booking still confirmed, seats unchanged |

T098 and T125 use a thin **fault-injecting wrapper around the real Mongo repository**,
installed via dependency override. That isn't a fake: every other call still hits Mongo,
so the rollback being tested is the real one.

**How T143 forces the race.** Repeating delete and book in a loop would only *sometimes*
hit the dangerous interleaving, so a regression could slip through CI. Instead T143
controls the order with a test-only barrier around the real booking repository:

1. Start the delete. Its transaction reads "no confirmed bookings" (this read fixes its
   snapshot), then the barrier pauses it before it writes.
2. Book 1 ticket through the API; it commits (201).
3. Release the barrier. The delete's write to the event document now conflicts with the
   booking's committed write, `with_transaction` reruns the callback, the barrier lets
   the second call through, and the check finds the booking → 409.

Against the Phase 3 delete (no transaction) the same steps delete the event under a
confirmed booking, so the test is red on every run until delete uses `uow.run(...)`.

**How T140 and T141 go red honestly.** The design above is the end state, not the first
code. The first booking and cancel implementations are the simplest that pass the
single-request tests, and they run **without a transaction**: read, check in Python,
write. That code has a genuine race, which T140 and T141 expose. A naive version *inside*
a transaction wouldn't work for this: concurrent transactions writing the same event
document conflict and retry, so they serialise and the test would pass immediately.
The transaction arrives later, driven by T098 and T125. The full order is in
[07 §1](07-test-plan.md#1-tdd-commit-pattern-r31-r33-r34).

---

## Questions a reviewer might ask

1. **Why do you need a transaction if the conditional update is already atomic?**
   The update protects one document. A booking changes two: the event's seats and a new
   booking. Without the transaction, a failure between them leaves seats taken with no
   booking (R42).
2. **Snapshot isolation allows write skew. Where could that bite you?**
   Delete-vs-book is the one place: delete *reads* bookings and *writes* the event.
   It's safe only because booking also writes the event document, which forces a
   conflict. T143 guards this.
3. **What if `with_transaction` runs your callback twice?**
   That's expected on a write conflict. The callback only touches the database, uses a
   `now` captured beforehand, and builds documents from what it just read, so a rerun
   gives the same result. Logging happens after commit.
4. **Why not lock the event document?**
   MongoDB has no `SELECT ... FOR UPDATE`, and simulating locks adds lock fields and
   timeouts. A conditional update is the native way to express "only if enough seats".
5. **How do you know your concurrency test really runs in parallel?**
   It uses `asyncio.gather` over one HTTP client and a real database, and every request
   awaits database I/O, so their reads and writes interleave. The evidence is that it
   went red first: against the naive read-check-write (no transaction, no conditional
   filter) it produced negative seats and extra bookings. We never break code on purpose
   to make it fail; if it hadn't gone red, the commit would say so.
