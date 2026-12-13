# ADR-0016: Render deploys the same backend Dockerfile

- **Status:** Accepted, 11 Dec 2026; amended 13 Dec 2026 (regions)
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
- Render has no Mumbai region and the Atlas cluster is in Mumbai, so the API runs in
  Singapore and every database round trip costs about 80 ms. We accept slower bookings, and
  more retries when many people book one event at once. Moving the cluster to Singapore
  would fix it without code changes. Details in [08 §1](../08-deployment.md#1-overview).
