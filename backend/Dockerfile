FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:0.11.32 /uv /usr/local/bin/uv

WORKDIR /srv

# Dependencies first, so code changes don't invalidate this layer.
COPY pyproject.toml uv.lock .python-version ./
RUN uv sync --frozen --no-dev

COPY app ./app

RUN useradd --create-home --uid 10001 api && chown -R api /srv
USER api

ENV PATH="/srv/.venv/bin:$PATH" \
    PYTHONUNBUFFERED=1

EXPOSE 8000

# --no-proxy-headers (uvicorn's default is on for loopback peers): the rate limiter reads X-Forwarded-For itself, taking only
# the rightmost entry (06 §5). Shell form so Render's $PORT is expanded.
CMD uvicorn --factory app.main:create_app_from_environment --host 0.0.0.0 --port ${PORT:-8000} --no-proxy-headers
