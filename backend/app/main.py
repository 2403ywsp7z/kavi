# 

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import (
    analytics,
    appointments,
    business,
    faqs,
    health,
    handoffs,
    meetings,
    planner,
)
from app.config import Settings, get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging
from app.core.security import (
    MaxRequestSizeMiddleware,
    RateLimitMiddleware,
    SecurityHeadersMiddleware,
    WorkspaceAuthMiddleware,
)
from app.database import verify_database_connection
from app.voice import router as voice_router


def create_app(custom_settings: Settings | None = None) -> FastAPI:
    """Create and configure the KAVI Phase 2 FastAPI application."""

    settings = custom_settings or get_settings()

    logger = configure_logging(
        level=settings.log_level,
        secrets=[settings.supabase_service_role_key],
    )

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        scheduler = None
        try:
            try:
                from business_config import get_business_config
            except ModuleNotFoundError:
                from backend.business_config import get_business_config
            get_business_config()
        except Exception as exc:
            logger.error("Business configuration is invalid (%s)", type(exc).__name__)
            raise
        try:
            from app.planning_jobs import start_scheduler
            scheduler = start_scheduler()
        except Exception as exc:
            logger.warning("Nightly planner scheduler unavailable (%s)", type(exc).__name__)
        issues = settings.configuration_issues()

        if issues:
            logger.warning(
                "Startup configuration incomplete (%d issue(s)): %s",
                len(issues),
                " ".join(issues),
            )
        else:
            db_status = verify_database_connection(settings)

            if db_status["connected"]:
                logger.info("Startup Supabase connectivity check passed.")
            else:
                logger.warning(
                    "Startup Supabase check not connected: %s",
                    db_status["reason"],
                )

        yield
        if scheduler:
            scheduler.shutdown(wait=False)

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "Phase 2 FastAPI + Supabase backend foundation "
            "for KAVI AI Voice Agent."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )
    if custom_settings is not None:
        app.dependency_overrides[get_settings] = lambda: custom_settings

    # Security middleware
    app.add_middleware(
        SecurityHeadersMiddleware
    )
    app.add_middleware(WorkspaceAuthMiddleware, token=settings.kavi_workspace_token, test_mode=settings.app_env.lower() == "test")

    app.add_middleware(
        MaxRequestSizeMiddleware,
        max_bytes=settings.max_request_size_bytes,
    )

    app.add_middleware(
        RateLimitMiddleware,
        requests_per_minute=settings.rate_limit_per_minute,
    )

    # CORS configuration
    allowed_origins = list(
        dict.fromkeys(
            [
                *settings.cors_origin_list,
                "http://localhost:5174",
                "http://127.0.0.1:5174",
                "http://localhost:5173",
                "http://127.0.0.1:5173",
            ]
        )
    )

    # Keep CORS as the outermost middleware
    app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_credentials=False,
        allow_methods=[
            "GET",
            "POST",
            "PUT",
            "PATCH",
            "DELETE",
            "OPTIONS",
        ],
        allow_headers=["*"],
    )

    # Exception handlers
    register_exception_handlers(app)

    # API routes
    app.include_router(health.router)
    app.include_router(business.router)
    app.include_router(handoffs.router)
    app.include_router(appointments.router)
    app.include_router(faqs.router)
    app.include_router(meetings.router)
    app.include_router(planner.router)
    app.include_router(analytics.router)
    app.include_router(voice_router)

    return app


app = create_app()
