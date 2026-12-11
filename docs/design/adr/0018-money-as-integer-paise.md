# ADR-0018: Money as integer paise, INR only

- **Status:** Accepted, 11 Dec 2026
- **Covers:** A12

## Context

Prices and totals must be exact.

## Options

1. **Integer paise** (chosen)
2. `Decimal128`
3. Floats

## Decision

Store and transfer `price_paise`, `unit_price_paise`, `total_price_paise` as integers. Price 0 (free) is allowed. The UI formats as ₹ with `Intl.NumberFormat('en-IN')`.

## Consequences

- No rounding errors; native JSON and BSON type.
- Field names carry the unit, so nobody mistakes paise for rupees.
- Multi-currency would need a currency field later.
