# 03 · Data model

Database: one MongoDB database (`event_booking`; tests use a uniquely named database per
run). Three collections. All timestamps are BSON dates in UTC. All money is integer paise.

![Data model](diagrams/png/03-data-model.png)

*Source: [diagrams/03-data-model.drawio](diagrams/03-data-model.drawio)*

## 1. `users`

| Field | BSON type | Rules |
|---|---|---|
| `_id` | ObjectId | Generated |
| `name` | string | Trimmed, 1–100 chars |
| `email` | string | Trimmed, lowercased, valid email, ≤ 254 chars, **unique** |
| `password_hash` | string | Argon2id PHC string; never returned by the API |
| `role` | string | `user` \| `admin`; register always writes `user` |
| `created_at` | date | Set on insert |

**Indexes**

| Name | Keys | Options | Serves |
|---|---|---|---|
| `uniq_email` | `{ email: 1 }` | unique | Login lookup; duplicate check (R3, A5) |

## 2. `events`

| Field | BSON type | Rules |
|---|---|---|
| `_id` | ObjectId | The event's unique ID (R11) |
| `code` | string | Trimmed, uppercased, `^[A-Z0-9-]{3,20}$`, **unique** (R12, A10) |
| `name` | string | Trimmed, 1–120 chars |
| `venue` | string | Trimmed, 1–120 chars |
| `category` | string | `concert` \| `conference` \| `sports` \| `theatre` (A11) |
| `starts_at` | date | UTC; in the future when created or updated (R44, A7) |
| `price_paise` | int64 | 0 – 10 000 000 (₹1,00,000) (A12) |
| `seats_available` | int32 | ≥ 0. Set on create (1–100 000); afterwards changed **only** by `$inc` (A8) |
| `created_at` | date | Set on insert |
| `updated_at` | date | Set on insert and every write |

**Indexes**

| Name | Keys | Options | Serves |
|---|---|---|---|
| `uniq_code` | `{ code: 1 }` | unique | R12; duplicate check via `DuplicateKeyError`, no check-then-insert race |
| `starts_at` | `{ starts_at: 1 }` | | Upcoming list and date-range search, sorted by start (R7, R8) |
| `category_starts_at` | `{ category: 1, starts_at: 1 }` | | Category filter with upcoming sort (R8) |

Name and venue search uses an escaped, case-insensitive regex. It can't use an index
efficiently; at this data size the `starts_at` filter narrows the scan first. A `$text`
index was rejected because it matches whole words only, so partial-name search breaks.

## 3. `bookings`

| Field | BSON type | Rules |
|---|---|---|
| `_id` | ObjectId | Generated |
| `user_id` | ObjectId | The booker (R16) |
| `event_id` | ObjectId | The event (R16). May dangle after the event is deleted (only possible when no confirmed bookings remain) |
| `event` | object | **Snapshot** for display (A6, D5): `{ code, name, venue, category, starts_at }`. Refreshed by event `PUT`. Never used for rule checks |
| `tickets` | int32 | ≥ 1 (R14) |
| `unit_price_paise` | int64 | Event price at booking time (R16) |
| `total_price_paise` | int64 | `unit_price_paise × tickets`, computed once by `domain.rules.total_price` (R16) |
| `status` | string | `confirmed` \| `cancelled` (R16) |
| `booked_at` | date | Set on insert (R16) |
| `cancelled_at` | date \| null | Set when cancelled |
| `idempotency_key` | string | Optional, 1–100 chars, only present when the client sent `Idempotency-Key` (X5) |

`can_cancel` is **not stored**. It's computed per request:
`status == confirmed and now < live event.starts_at`. For listing, the snapshot's
`starts_at` is used, which D5 keeps in sync with the live event.

**Indexes**

| Name | Keys | Options | Serves |
|---|---|---|---|
| `user_booked_at` | `{ user_id: 1, booked_at: -1 }` | | `GET /api/bookings/me`, newest first (R18) |
| `event_status` | `{ event_id: 1, status: 1 }` | | Delete check "any confirmed booking?" (A6); snapshot refresh (D5) |
| `uniq_user_idempotency_key` | `{ user_id: 1, idempotency_key: 1 }` | unique, `partialFilterExpression: { idempotency_key: { $type: "string" } }` | Replay detection (X5); bookings without a key are unaffected |

## 4. Relationships

- `users 1 ── * bookings` via `bookings.user_id`.
- `events 1 ── * bookings` via `bookings.event_id`.
- No foreign keys in MongoDB. Integrity is kept by the services and transactions:
  - A booking is only inserted in the same transaction that decremented its event's seats.
  - An event can only be deleted when it has no confirmed bookings, checked in a
    transaction that conflicts with any concurrent booking ([05 §6](05-concurrency.md#6-delete-and-update-vs-book)).

Why a snapshot and not a `$lookup`: `bookings/me` stays a single indexed query, and
cancelled bookings of deleted events stay readable ([ADR-0005](adr/0005-refresh-booking-snapshots-on-event-update.md)).

## 5. Collection validators (X8, cut)

**Not built** ([01 §4](01-requirements.md#4-polish-cut-order)). This is what they would be.

Defence in depth for invariants that must hold even if application code is wrong.
Applied by `ensure_indexes()` with `collMod` (or `create_collection`), `validationLevel: strict`,
`validationAction: error`.

```js
// events
{ $jsonSchema: {
    bsonType: "object",
    required: ["code", "name", "venue", "category", "starts_at", "price_paise", "seats_available"],
    properties: {
      seats_available: { bsonType: ["int", "long"], minimum: 0 },
      price_paise:     { bsonType: ["int", "long"], minimum: 0 },
      category:        { enum: ["concert", "conference", "sports", "theatre"] },
      starts_at:       { bsonType: "date" }
} } }

// bookings
{ $jsonSchema: {
    bsonType: "object",
    required: ["user_id", "event_id", "tickets", "unit_price_paise", "total_price_paise", "status", "booked_at"],
    properties: {
      tickets:           { bsonType: ["int", "long"], minimum: 1 },
      total_price_paise: { bsonType: ["int", "long"], minimum: 0 },
      status:            { enum: ["confirmed", "cancelled"] }
} } }

// users
{ $jsonSchema: {
    bsonType: "object",
    required: ["email", "password_hash", "role"],
    properties: { role: { enum: ["user", "admin"] } }
} }
```

The key one is `seats_available ≥ 0`: if a bug ever skipped the conditional filter, the
`$inc` would fail validation instead of overselling.

Validators are deliberately minimal. Lengths, formats and cross-field rules live in
Pydantic and the domain, where they produce good error messages.

## 6. Example documents

```json
// events
{
  "_id": { "$oid": "6759a1f0c2a4b81e2f3d4a10" },
  "code": "COLDPLAY-MUM-26",
  "name": "Coldplay: Music of the Spheres",
  "venue": "DY Patil Stadium, Navi Mumbai",
  "category": "concert",
  "starts_at": { "$date": "2026-12-20T13:30:00Z" },
  "price_paise": 450000,
  "seats_available": 118,
  "created_at": { "$date": "2026-12-11T09:00:00Z" },
  "updated_at": { "$date": "2026-12-11T09:00:00Z" }
}

// bookings
{
  "_id": { "$oid": "6759a2b3c2a4b81e2f3d4a55" },
  "user_id": { "$oid": "6759a0aac2a4b81e2f3d4a01" },
  "event_id": { "$oid": "6759a1f0c2a4b81e2f3d4a10" },
  "event": {
    "code": "COLDPLAY-MUM-26",
    "name": "Coldplay: Music of the Spheres",
    "venue": "DY Patil Stadium, Navi Mumbai",
    "category": "concert",
    "starts_at": { "$date": "2026-12-20T13:30:00Z" }
  },
  "tickets": 2,
  "unit_price_paise": 450000,
  "total_price_paise": 900000,
  "status": "confirmed",
  "booked_at": { "$date": "2026-12-11T10:15:00Z" },
  "cancelled_at": null
}
```

---

## Questions a reviewer might ask

1. **Why MongoDB for data this relational?**
   It was a fixed decision. The model is small and the one cross-document invariant
   (seats vs bookings) is handled with transactions and conditional updates, which Mongo
   supports on a replica set.
2. **Why store both `unit_price_paise` and `total_price_paise`?**
   The spec requires the total. Storing the unit price too records *why* the total is
   what it is, and lets the UI show "2 × ₹4,500".
3. **Why not store `total_seats` or a sold count?**
   The spec defines seats available, and nothing needs capacity. One counter means one
   place that can be wrong; adding capacity later is a small change.
4. **Why is the snapshot never used for the cancel rule?**
   It's a display copy. Rules read the live event inside the transaction, so a stale or
   lagging snapshot can't let a cancel through after the event starts.
5. **Isn't a regex search slow?**
   An unanchored regex scans, but only documents left after the indexed `starts_at`
   filter. At kata scale that's microseconds. At real scale I'd use Atlas Search.
