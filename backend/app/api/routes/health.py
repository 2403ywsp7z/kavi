from __future__ import annotations

from fastapi import APIRouter, Depends

from app.config import Settings, get_settings
from app.database import verify_database_connection
from app.schemas.common import HealthResponse

router = APIRouter(tags=["Health"])


def _build_health_payload(settings: Settings) -> HealthResponse:
    db_check = verify_database_connection(settings)
    connected = bool(db_check.get("connected"))
    return HealthResponse(
        status="ok" if connected else "degraded",
        backend_status="online",
        database_connected=connected,
        database_status="connected" if connected else "disconnected",
        api_version=settings.app_version,
        environment=settings.app_env,
        message=str(db_check.get("reason", "")),
    )


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Root system health check",
    description="Reports backend operational state and real Supabase PostgreSQL connectivity without exposing credentials.",
)
def get_root_health(settings: Settings = Depends(get_settings)) -> HealthResponse:
    return _build_health_payload(settings)


@router.get(
    "/api/v1/health",
    response_model=HealthResponse,
    summary="API v1 health check",
    description="Versioned health endpoint consumed by the KAVI frontend status indicator.",
)
def get_v1_health(settings: Settings = Depends(get_settings)) -> HealthResponse:
    return _build_health_payload(settings)
