from fastapi import FastAPI, Request
from fastapi.exception_handlers import http_exception_handler
from fastapi.responses import JSONResponse, Response
from starlette.exceptions import HTTPException as StarletteHTTPException


def error_response(status_code: int, code: str, message: str) -> JSONResponse:
    """Every non-2xx response uses this one envelope; clients switch on `code`."""
    return JSONResponse(
        status_code=status_code,
        content={"error": {"code": code, "message": message}},
    )


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(StarletteHTTPException)
    async def handle_http_exception(request: Request, exc: StarletteHTTPException) -> Response:
        # Starlette raises this for routing failures, such as a path no route matches.
        if exc.status_code == 404:
            return error_response(404, "NOT_FOUND", "The requested resource was not found.")
        return await http_exception_handler(request, exc)
