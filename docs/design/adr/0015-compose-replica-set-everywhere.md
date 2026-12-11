# ADR-0015: One Docker Compose file with a single-node replica set everywhere

- **Status:** Accepted, 11 Dec 2026
- **Covers:** D14, X4

## Context

Transactions need a replica set, locally and in CI.

## Options

1. **One `docker-compose.yml`, `mongo:8 --replSet rs0`, healthcheck initiates the set; same file in CI** (chosen)
2. Testcontainers for Python
3. A community GitHub Action in CI, compose locally

## Decision

The compose healthcheck runs `rs.initiate` if needed and reports healthy once the node is primary. Clients connect with `directConnection=true`.

## Consequences

- One mechanism, so local and CI can't disagree.
- Developers need Docker running before tests.
