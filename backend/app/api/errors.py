import logging
from collections.abc import Mapping, Sequence
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exception_handlers import http_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.domain.errors import DomainError, InvalidField, RateLimited

logger = logging.getLogger(__name__)

# Routing failures raised by Starlette, expressed in our envelope.
_ROUTING_ERRORS: dict[int, tuple[str, str]] = {
    404: ("NOT_FOUND", "The requested resource was not found."),
    405: ("METHOD_NOT_ALLOWED", "This method is not allowed on this resource."),
}


# The one table deciding the HTTP status of each domain error code (02 §5).
_DOMAIN_ERROR_STATUS: dict[str, int] = {
    "VALIDATION_ERROR": 422,
    "UNAUTHENTICATED": 401,
    "INVALID_CREDENTIALS": 401,
    "ADMIN_ONLY": 403,
    "NOT_BOOKING_OWNER": 403,
    "EVENT_NOT_FOUND": 404,
    "BOOKING_NOT_FOUND": 404,
    "EMAIL_ALREADY_REGISTERED": 409,
    "EVENT_CODE_TAKEN": 409,
    "EVENT_ALREADY_STARTED": 409,
    "INSUFFICIENT_SEATS": 409,
    "IDEMPOTENCY_KEY_REUSED": 409,
    "EVENT_HAS_BOOKINGS": 409,
    "BOOKING_ALREADY_CANCELLED": 409,
    "RATE_LIMITED": 429,
}


def error_response(
    status_code: int,
    code: str,
    message: str,
    headers: Mapping[str, str] | None = None,
    details: list[dict[str, str]] | None = None,
) -> JSONResponse:
    """Every non-2xx response uses this one envelope; clients switch on `code`."""
    error: dict[str, Any] = {"code": code, "message": message}
    if details is not None:
        error["details"] = details
    return JSONResponse(status_code=status_code, content={"error": error}, headers=headers)


def _validation_details(errors: Sequence[Any]) -> list[dict[str, str]]:
    details = []
    for error in errors:
        location = error["loc"]
        # Drop the "body"/"query" prefix, so "field" is the dotted path inside the
        # body or the query parameter's name (04 §1).
        path = location[1:] if len(location) > 1 else location
        details.append({"field": ".".join(str(part) for part in path), "message": error["msg"]})
    return details


class UnexpectedErrorMiddleware:
    """Turns any exception nothing else handles into the 500 envelope, and logs it.

    A middleware and not an exception handler: Starlette runs an `Exception` handler
    outside every middleware, so its response would have no CORS header and the
    browser would hide it from the SPA. Must be added before CORSMiddleware, so that
    it runs inside it (02 §5).
    """

    def __init__(self, app: ASGIApp) -> None:
        self._app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self._app(scope, receive, send)
            return

        response_started = False

        async def tracking_send(message: Message) -> None:
            nonlocal response_started
            if message["type"] == "http.response.start":
                response_started = True
            await send(message)

        try:
            await self._app(scope, receive, tracking_send)
        except Exception as exc:
            # The details go to the log only: exception text can name hosts, queries
            # or data (06 §6). The path is logged without its query string.
            logger.error("Unhandled error on %s %s", scope["method"], scope["path"], exc_info=exc)
            if response_started:
                # Too late for a second response; let the server drop the connection.
                raise
            response = error_response(
                500, "INTERNAL_ERROR", "Something went wrong. Please try again."
            )
            await response(scope, receive, send)


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(StarletteHTTPException)
    async def handle_http_exception(request: Request, exc: StarletteHTTPException) -> Response:
        if exc.status_code in _ROUTING_ERRORS:
            code, message = _ROUTING_ERRORS[exc.status_code]
            # Keep Starlette's headers: a 405 carries the Allow header.
            return error_response(exc.status_code, code, message, exc.headers)
        return await http_exception_handler(request, exc)

    @app.exception_handler(DomainError)
    async def handle_domain_error(request: Request, exc: DomainError) -> Response:
        status_code = _DOMAIN_ERROR_STATUS[exc.code]
        # RFC 9110: every 401 must name the authentication scheme to use.
        headers = {"WWW-Authenticate": "Bearer"} if status_code == 401 else None
        if isinstance(exc, RateLimited):
            headers = {"Retry-After": str(exc.retry_after_seconds)}
        details = None
        if isinstance(exc, InvalidField):
            details = [{"field": exc.field, "message": exc.field_message}]
        return error_response(status_code, exc.code, exc.message, headers, details)

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(request: Request, exc: RequestValidationError) -> Response:
        return error_response(
            422,
            "VALIDATION_ERROR",
            "The request has invalid fields.",
            details=_validation_details(exc.errors()),
        )
