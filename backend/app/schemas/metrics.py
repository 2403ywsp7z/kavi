from __future__ import annotations

from datetime import datetime
from typing import List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, Field


class MetricRecordResponse(BaseModel):
    id: UUID
    session_id: UUID
    turn_id: str
    stt_latency: float
    llm_latency: float
    tts_latency: float
    total_latency: float
    token_count: int
    audio_seconds: float
    estimated_cost: float
    created_at: datetime


class MetricChartPoint(BaseModel):
    label: str
    value: float


class AnalyticsOverviewResponse(BaseModel):
    total_turns: int
    total_sessions: int
    avg_stt_latency_ms: Optional[float] = None
    avg_llm_latency_ms: Optional[float] = None
    avg_tts_latency_ms: Optional[float] = None
    avg_total_latency_ms: Optional[float] = None
    total_tokens: int
    total_audio_seconds: float
    total_estimated_cost_usd: float


class AnalyticsMetricsResponse(BaseModel):
    timeframe: Literal["24h", "7d", "30d"]
    total: int
    items: List[MetricRecordResponse]
    stt_latency_series: List[MetricChartPoint]
    llm_latency_series: List[MetricChartPoint]
    tts_latency_series: List[MetricChartPoint]
    total_latency_series: List[MetricChartPoint]
    estimated_cost_series: List[MetricChartPoint]
    token_consumption_series: List[MetricChartPoint]
    conversation_duration_series: List[MetricChartPoint] = Field(default_factory=list)


class SessionResponse(BaseModel):
    id: UUID
    mode: Literal["assistant", "meeting"]
    started_at: datetime
    ended_at: Optional[datetime] = None
    language_detected: Optional[str] = None
    status: Literal["active", "completed", "cancelled"]
    duration_seconds: Optional[float] = None


class AnalyticsSessionsResponse(BaseModel):
    total: int
    items: List[SessionResponse]
