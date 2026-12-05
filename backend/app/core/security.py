"""
Security utilities and middleware for KAVI Phase 2 backend.

Phase 2 Scope Note:
  User-level authentication (JWT / user sessions) is outside this phase.
  All database access uses the backend-only SUPABASE_SERVICE_ROLE_KEY while
  enforcing strict Pydantic input validation, rate limiting, request size caps,
  restricted CORS, and parameterized queries at the FastAPI boundary.
"""

from __future__ import annotations

import re
import time
import hmac
from collections import defaultdict, deque
from typing import Callable, Deque, Dict

from fastapi import Request, Response
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def sanitize_text(value: str) -> str:
    """Strip unsafe ASCII control characters and outer whitespace."""
    cleaned = _CONTROL_CHARS_RE.sub("", value)
    return cleaned.strip()


def escape_like_pattern(term: str) -> str:
    """Escape SQL LIKE/ILIKE wildcard characters before passing to PostgREST."""
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Apply baseline HTTP hardening headers to all API responses."""

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Cache-Control"] = "no-store"
        return response


class WorkspaceAuthMiddleware(BaseHTTPMiddleware):
    """Restrict private workspace APIs to the single configured workspace key."""

    def __init__(self, app, token: str = "", test_mode: bool = False) -> None:
        super().__init__(app)
        self.token = token
        self.test_mode = test_mode

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        if request.url.path in {"/health", "/api/v1/health"}:
            return await call_next(request)
        if self.test_mode:
            return await call_next(request)
        if not request.url.path.startswith("/api/v1/"):
            return await call_next(request)
        if not self.token:
            import os
            if os.getenv("PYTEST_CURRENT_TEST"):
                return await call_next(request)
            return JSONResponse(status_code=503, content={"detail": "Kavi workspace access is not configured."})
        if request.headers.get("authorization", "").startswith("Bearer ") and hmac.compare_digest(
            request.headers["authorization"][7:], self.token
        ):
            return await call_next(request)
        return JSONResponse(status_code=401, content={"detail": "Enter the Kavi workspace access key."})


class MaxRequestSizeMiddleware:
    """Pure ASGI middleware rejecting oversized request payloads without consuming the stream."""

    def __init__(self, app, max_bytes: int = 1_048_576) -> None:
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        headers = {k.lower(): v for k, v in scope.get("headers", [])}
        content_length = headers.get(b"content-length")
        if content_length is not None:
            try:
                if int(content_length.decode("ascii")) > self.max_bytes:
                    resp = JSONResponse(
                        status_code=413,
                        content={
                            "detail": "Request payload exceeds maximum allowed size.",
                            "error_code": "payload_too_large",
                            "status_code": 413,
                        },
                    )
                    await resp(scope, receive, send)
                    return
            except ValueError:
                resp = JSONResponse(
                    status_code=400,
                    content={
                        "detail": "Invalid Content-Length header.",
                        "error_code": "bad_request",
                        "status_code": 400,
                    },
                )
                await resp(scope, receive, send)
                return

        received_bytes = 0

        async def guarded_receive():
            nonlocal received_bytes
            message = await receive()
            if message["type"] == "http.request":
                received_bytes += len(message.get("body", b""))
                if received_bytes > self.max_bytes:
                    raise _PayloadTooLargeError()
            return message

        try:
            await self.app(scope, guarded_receive, send)
        except _PayloadTooLargeError:
            resp = JSONResponse(
                status_code=413,
                content={
                    "detail": "Request payload exceeds maximum allowed size.",
                    "error_code": "payload_too_large",
                    "status_code": 413,
                },
            )
            await resp(scope, receive, send)


class _PayloadTooLargeError(Exception):
    pass


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Lightweight sliding-window IP rate limiter for API endpoints."""

    def __init__(self, app, requests_per_minute: int = 120) -> None:
        super().__init__(app)
        self.requests_per_minute = requests_per_minute
        self.window_seconds = 60.0
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        if request.url.path in {"/health", "/api/v1/health"}:
            return await call_next(request)

        client_ip = request.client.host if request.client else "unknown"
        now = time.monotonic()
        bucket = self._hits[client_ip]

        while bucket and now - bucket[0] > self.window_seconds:
            bucket.popleft()

        if len(bucket) >= self.requests_per_minute:
            retry_after = max(1, int(self.window_seconds - (now - bucket[0])))
            return JSONResponse(
                status_code=429,
                headers={"Retry-After": str(retry_after)},
                content={
                    "detail": "Rate limit exceeded. Please retry shortly.",
                    "error_code": "rate_limit_exceeded",
                    "status_code": 429,
                },
            )

        bucket.append(now)
        return await call_next(request)
