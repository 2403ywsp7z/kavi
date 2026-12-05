from __future__ import annotations

from typing import Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from supabase import Client

from app.database import get_db_client
from app.schemas.handoff import HandoffCreate, HandoffResponse, HandoffStatusUpdate
from app.services import handoff_service

router = APIRouter(prefix="/api/v1/handoffs", tags=["Human Handoff"])


@router.post("", response_model=HandoffResponse, status_code=201)
def create_handoff(payload: HandoffCreate, client: Client = Depends(get_db_client)):
    return handoff_service.create_handoff(client, payload)


@router.get("", response_model=list[HandoffResponse])
def get_handoffs(status: Optional[Literal["open", "in_progress", "resolved"]] = Query(default="open"), limit: int = Query(default=100, ge=1, le=200), client: Client = Depends(get_db_client)):
    return handoff_service.list_handoffs(client, status=status, limit=limit)


@router.patch("/{handoff_id}", response_model=HandoffResponse)
def patch_handoff(handoff_id: UUID, payload: HandoffStatusUpdate, client: Client = Depends(get_db_client)):
    return handoff_service.update_handoff(client, handoff_id, payload.status)
