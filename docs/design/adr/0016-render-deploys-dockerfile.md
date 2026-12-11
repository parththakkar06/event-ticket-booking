# ADR-0016: Render deploys the same backend Dockerfile

- **Status:** Accepted, 11 Dec 2026
- **Covers:** D15

## Context

We already need a backend Dockerfile for local development.

## Options

1. **Render Docker runtime with the same Dockerfile, via `render.yaml`** (chosen)
2. Render's native Python runtime

## Decision

Deploy the Dockerfile; health check `/api/health`; auto-deploy after CI checks pass.

## Consequences

- Local, CI and production run the same image.
- Builds are slower than the native runtime.
