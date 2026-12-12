# ADR-0020: Admins created by a CLI script

- **Status:** Accepted, 11 Dec 2026
- **Covers:** A1

## Context

The spec has admin-only endpoints but no way to become an admin.

## Options

1. **CLI script that creates or promotes an admin by email** (chosen)
2. Seed an admin from environment variables at startup

## Decision

`python -m app.scripts.create_admin --email ...` prompts for name and password and writes `role: admin`. Register never accepts a role.

- A new email: prompts for name and password (hidden input), checked by the same rules as register.
- An existing email: only the role changes. The script doesn't prompt, and the name and password stay as they are.
- It needs `MONGODB_URI` (and optionally `MONGODB_DB`) and no other setting, and creates the indexes first, so it also works before the API's first start.

## Consequences

- No admin password lives in deployment config; no startup side effects.
- Making an admin needs database access (by design).
