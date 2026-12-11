# ADR-0008: Argon2id via pwdlib

- **Status:** Accepted, 11 Dec 2026
- **Covers:** D7, A24

## Context

Passwords need a slow, modern hash. `passlib` is unmaintained and breaks with recent `bcrypt` releases.

## Options

1. **`pwdlib[argon2]`** (chosen)
2. `argon2-cffi` directly
3. `bcrypt`

## Decision

Use `PasswordHash.recommended()` (Argon2id) behind a `PasswordHasher` protocol. Verify against a dummy hash for unknown emails.

## Consequences

- Memory-hard hashing; no 72-byte truncation.
- One small dependency, the one FastAPI's docs now use.
- Tests can swap in a cheap hasher through the protocol if the suite slows.
- **Future work:** rehash on login with pwdlib's `verify_and_update` when the Argon2
  parameters change. Not built: no requirement needs it, and testing it means changing
  the parameters between hashing and login.
