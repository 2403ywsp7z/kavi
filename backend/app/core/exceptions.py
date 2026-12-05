from __future__ import annotations

import logging
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

logger = logging.getLogger("kavi.exceptions")


class KaviError(Exception):
    """Base domain exception mapped to safe JSON API errors."""

    status_code: int = 500
    error_code: str = "internal_error"

    def __init__(self, message: str, *, status_code: int | None = None, error_code: str | None = None):
        super().__init__(message)
        self.message = message
        if status_code is not None:
            self.status_code = status_code
        if error_code is not None:
            self.error_code = error_code


class ConfigurationError(KaviError):
    status_code = 503
    error_code = "configuration_error"


class DatabaseUnavailableError(KaviError):
    status_code = 503
    error_code = "database_unavailable"


class NotFoundError(KaviError):
    status_code = 404
    error_code = "not_found"


class ConflictError(KaviError):
    status_code = 409
    error_code = "conflict"


class ValidationDomainError(KaviError):
    status_code = 422
    error_code = "validation_error"


def register_exception_handlers(app: FastAPI) -> None:
    """Attach safe, consistent error handlers that never leak raw secrets or tracebacks."""

    @app.exception_handler(KaviError)
    async def handle_kavi_error(_request: Request, exc: KaviError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "detail": exc.message,
                "error_code": exc.error_code,
                "status_code": exc.status_code,
            },
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
        sanitized_errors = [
            {
                "loc": list(err.get("loc", [])),
                "msg": str(err.get("msg", "Invalid input")),
                "type": str(err.get("type", "value_error")),
            }
            for err in exc.errors()
        ]
        return JSONResponse(
            status_code=422,
            content={
                "detail": "Request validation failed.",
                "error_code": "validation_error",
                "status_code": 422,
                "errors": sanitized_errors,
            },
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(_request: Request, exc: Exception) -> JSONResponse:
        logger.error("Unhandled exception during request processing: %s", type(exc).__name__)
        return JSONResponse(
            status_code=500,
            content={
                "detail": "An unexpected internal error occurred.",
                "error_code": "internal_server_error",
                "status_code": 500,
            },
        )
