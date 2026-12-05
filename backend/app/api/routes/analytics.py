from __future__ import annotations

from typing import Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from supabase import Client

from app.database import get_db_client
from app.schemas.metrics import (
    AnalyticsMetricsResponse,
    AnalyticsOverviewResponse,
    AnalyticsSessionsResponse,
)
from app.services import analytics_service

router = APIRouter(prefix="/api/v1/analytics", tags=["Analytics"])


@router.get(
    "/overview",
    response_model=AnalyticsOverviewResponse,
    summary="Analytics overview",
    description="Retrieve aggregated latency, token, audio, and cost metrics from Supabase. Returns zeroes when no telemetry exists.",
)
def get_analytics_overview(
    client: Client = Depends(get_db_client),
) -> AnalyticsOverviewResponse:
    return analytics_service.get_overview(client)


@router.get(
    "/metrics",
    response_model=AnalyticsMetricsResponse,
    summary="Analytics time-series metrics",
    description="Retrieve persisted per-turn latency, token, and cost records formatted for frontend charts.",
)
def get_analytics_metrics(
    timeframe: Literal["24h", "7d", "30d"] = Query(default="7d"),
    session_id: Optional[UUID] = Query(default=None),
    limit: int = Query(default=200, ge=1, le=1000),
    client: Client = Depends(get_db_client),
) -> AnalyticsMetricsResponse:
    return analytics_service.get_metrics(
        client, timeframe=timeframe, session_id=session_id, limit=limit
    )


@router.get(
    "/sessions",
    response_model=AnalyticsSessionsResponse,
    summary="Voice and meeting sessions",
    description="Retrieve persisted assistant and meeting session records with calculated durations.",
)
def get_analytics_sessions(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    client: Client = Depends(get_db_client),
) -> AnalyticsSessionsResponse:
    return analytics_service.get_sessions(client, limit=limit, offset=offset)
