import pytest
from fastapi import FastAPI
from httpx import AsyncClient

from app.api.dependencies import get_database


async def test_unknown_route_returns_404_with_error_envelope(client: AsyncClient) -> None:
    response = await client.get("/api/no-such-route")

    assert response.status_code == 404
    assert response.json() == {
        "error": {"code": "NOT_FOUND", "message": "The requested resource was not found."}
    }


async def test_wrong_method_on_known_route_returns_405_with_error_envelope(
    client: AsyncClient,
) -> None:
    response = await client.post("/api/health")

    assert response.status_code == 405
    assert response.json() == {
        "error": {
            "code": "METHOD_NOT_ALLOWED",
            "message": "This method is not allowed on this resource.",
        }
    }


async def test_unexpected_exception_returns_a_bare_500_and_is_logged(
    client: AsyncClient, app: FastAPI, caplog: pytest.LogCaptureFixture
) -> None:
    bug = RuntimeError("internal detail: pool db-host-7 exhausted")

    def broken_database() -> None:
        raise bug

    app.dependency_overrides[get_database] = broken_database
    try:
        response = await client.get("/api/health")
    finally:
        del app.dependency_overrides[get_database]

    assert response.status_code == 500
    assert response.headers["content-type"] == "application/json"
    # The whole body: no stack trace and no exception text.
    assert response.json() == {
        "error": {"code": "INTERNAL_ERROR", "message": "Something went wrong. Please try again."}
    }
    # The exception itself is in the log record, so its stack trace is printed.
    (record,) = [r for r in caplog.records if r.name == "app.api.errors"]
    assert record.levelname == "ERROR"
    assert record.getMessage() == "Unhandled error on GET /api/health"
    assert record.exc_info is not None
    assert record.exc_info[1] is bug
    assert "broken_database" in caplog.text
