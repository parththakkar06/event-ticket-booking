# ADR-0003: Test persistence against a real replica set; no fake repositories

- **Status:** Accepted, 11 Dec 2026
- **Covers:** D3

## Context

The important behaviour (no overselling, single cancel, atomic writes) lives in MongoDB's conditional updates and transactions.

## Options

1. **Unit tests for pure rules; integration tests through HTTP against a real replica set; no fakes** (chosen)
2. Service unit tests with in-memory fake repositories
3. Integration tests only

## Decision

Pure functions get unit tests. Everything touching persistence is tested through the API against `mongo:8` as a single-node replica set. Fault injection wraps the real repository.

## Consequences

- Tests fail when atomicity breaks, which a fake would hide.
- The suite needs Docker and is slower (a few seconds of setup).
- CI and local runs use the same compose file ([ADR-0015](0015-compose-replica-set-everywhere.md)).
