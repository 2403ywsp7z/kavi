from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone
from typing import Literal, Optional
from uuid import UUID

from supabase import Client

from app.core.exceptions import DatabaseUnavailableError
from app.schemas.metrics import (
    AnalyticsMetricsResponse,
    AnalyticsOverviewResponse,
    AnalyticsSessionsResponse,
    MetricChartPoint,
    MetricRecordResponse,
    SessionResponse,
)

logger = logging.getLogger("kavi.services.analytics")

_TIMEFRAME_DAYS = {"24h": 1, "7d": 7, "30d": 30}


def _parse_dt(value: object) -> datetime:
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def get_overview(client: Client) -> AnalyticsOverviewResponse:
    try:
        metrics_res = client.table("metrics").select("*").execute()
        sessions_res = client.table("sessions").select("id", count="exact").execute()
    except Exception as exc:
        logger.error("Analytics overview query failed: %s", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to retrieve analytics overview from Supabase.") from exc

    rows = metrics_res.data or []
    total_sessions = sessions_res.count if sessions_res.count is not None else len(sessions_res.data or [])
    total_turns = len(rows)

    if total_turns == 0:
        return AnalyticsOverviewResponse(
            total_turns=0,
            total_sessions=total_sessions,
            avg_stt_latency_ms=None,
            avg_llm_latency_ms=None,
            avg_tts_latency_ms=None,
            avg_total_latency_ms=None,
            total_tokens=0,
            total_audio_seconds=0.0,
            total_estimated_cost_usd=0.0,
        )

    avg_stt = round(sum(float(r["stt_latency"]) for r in rows) / total_turns, 2)
    avg_llm = round(sum(float(r["llm_latency"]) for r in rows) / total_turns, 2)
    avg_tts = round(sum(float(r["tts_latency"]) for r in rows) / total_turns, 2)
    avg_total = round(sum(float(r["total_latency"]) for r in rows) / total_turns, 2)
    total_tokens = sum(int(r.get("token_count") or 0) for r in rows)
    total_audio = round(sum(float(r.get("audio_seconds") or 0.0) for r in rows), 2)
    total_cost = round(sum(float(r.get("estimated_cost") or 0.0) for r in rows), 6)

    return AnalyticsOverviewResponse(
        total_turns=total_turns,
        total_sessions=total_sessions,
        avg_stt_latency_ms=avg_stt,
        avg_llm_latency_ms=avg_llm,
        avg_tts_latency_ms=avg_tts,
        avg_total_latency_ms=avg_total,
        total_tokens=total_tokens,
        total_audio_seconds=total_audio,
        total_estimated_cost_usd=total_cost,
    )


def get_metrics(
    client: Client,
    *,
    timeframe: Literal["24h", "7d", "30d"] = "7d",
    session_id: Optional[UUID] = None,
    limit: int = 200,
) -> AnalyticsMetricsResponse:
    cutoff = datetime.now(timezone.utc) - timedelta(days=_TIMEFRAME_DAYS[timeframe])
    try:
        query = client.table("metrics").select("*", count="exact").gte("created_at", cutoff.isoformat())
        if session_id is not None:
            query = query.eq("session_id", str(session_id))
        result = query.order("created_at", desc=False).limit(limit).execute()
    except Exception as exc:
        logger.error("Analytics metrics query failed: %s", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to retrieve metrics from Supabase.") from exc

    rows = result.data or []
    items = [MetricRecordResponse(**row) for row in rows]

    try:
        sessions_result = (
            client.table("sessions")
            .select("started_at,ended_at,status")
            .gte("started_at", cutoff.isoformat())
            .order("started_at", desc=False)
            .limit(limit)
            .execute()
        )
    except Exception as exc:
        logger.error("Analytics session duration query failed: %s", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to retrieve session durations.") from exc

    def _label(row: MetricRecordResponse) -> str:
        return row.created_at.strftime("%m-%d %H:%M")

    return AnalyticsMetricsResponse(
        timeframe=timeframe,
        total=result.count if result.count is not None else len(items),
        items=items,
        stt_latency_series=[MetricChartPoint(label=_label(r), value=r.stt_latency) for r in items],
        llm_latency_series=[MetricChartPoint(label=_label(r), value=r.llm_latency) for r in items],
        tts_latency_series=[MetricChartPoint(label=_label(r), value=r.tts_latency) for r in items],
        total_latency_series=[MetricChartPoint(label=_label(r), value=r.total_latency) for r in items],
        estimated_cost_series=[MetricChartPoint(label=_label(r), value=r.estimated_cost) for r in items],
        token_consumption_series=[
            MetricChartPoint(label=_label(r), value=float(r.token_count)) for r in items
        ],
        conversation_duration_series=[
            MetricChartPoint(
                label=_parse_dt(row["started_at"]).strftime("%m-%d %H:%M"),
                value=round(max(0, ((_parse_dt(row.get("ended_at")) if row.get("ended_at") else datetime.now(timezone.utc)) - _parse_dt(row["started_at"])).total_seconds()) / 60, 2),
            )
            for row in (sessions_result.data or [])
        ],
    )


def get_sessions(client: Client, *, limit: int = 50, offset: int = 0) -> AnalyticsSessionsResponse:
    try:
        result = (
            client.table("sessions")
            .select("*", count="exact")
            .order("started_at", desc=True)
            .range(offset, offset + limit - 1)
            .execute()
        )
    except Exception as exc:
        logger.error("Analytics sessions query failed: %s", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to retrieve sessions from Supabase.") from exc

    rows = result.data or []
    items = []
    for row in rows:
        started = _parse_dt(row["started_at"])
        ended = _parse_dt(row["ended_at"]) if row.get("ended_at") else None
        duration = round((ended - started).total_seconds(), 2) if ended else None
        items.append(
            SessionResponse(
                id=row["id"],
                mode=row["mode"],
                started_at=started,
                ended_at=ended,
                language_detected=row.get("language_detected"),
                status=row["status"],
                duration_seconds=duration,
            )
        )

    total = result.count if result.count is not None else len(items)
    return AnalyticsSessionsResponse(total=total, items=items)
