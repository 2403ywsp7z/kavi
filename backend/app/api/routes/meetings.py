from __future__ import annotations

from typing import Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Body, Depends, Query, status
from supabase import Client

from app.database import get_db_client
from app.schemas.meeting import (
    MeetingCompleteRequest,
    MeetingCreate,
    MeetingListResponse,
    MeetingResponse,
    MeetingUpdate,
)
from app.services import meeting_service

router = APIRouter(prefix="/api/v1/meetings", tags=["Meetings"])


@router.post(
    "",
    response_model=MeetingResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create meeting record",
    description="Start and persist a meeting record (and linked session) in Supabase.",
)
def create_meeting(
    payload: MeetingCreate,
    client: Client = Depends(get_db_client),
) -> MeetingResponse:
    return meeting_service.create_meeting(client, payload)


@router.get(
    "",
    response_model=MeetingListResponse,
    summary="List meetings",
    description="Retrieve persisted meeting records ordered from newest to oldest.",
)
def list_meetings(
    status_filter: Optional[Literal["in_progress", "completed"]] = Query(
        default=None, alias="status"
    ),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    client: Client = Depends(get_db_client),
) -> MeetingListResponse:
    return meeting_service.list_meetings(
        client, status=status_filter, limit=limit, offset=offset
    )


@router.get(
    "/{meeting_id}",
    response_model=MeetingResponse,
    summary="Get meeting by ID",
    description="Retrieve full transcript, summary, decisions, and action items for a meeting.",
)
def get_meeting(
    meeting_id: UUID,
    client: Client = Depends(get_db_client),
) -> MeetingResponse:
    return meeting_service.get_meeting(client, meeting_id)


@router.patch(
    "/{meeting_id}",
    response_model=MeetingResponse,
    summary="Update meeting content",
    description="Update transcript chunks, summary sections, decisions, or action items for a persisted meeting.",
)
def update_meeting(
    meeting_id: UUID,
    payload: MeetingUpdate,
    client: Client = Depends(get_db_client),
) -> MeetingResponse:
    return meeting_service.update_meeting(client, meeting_id, payload)


@router.post(
    "/{meeting_id}/complete",
    response_model=MeetingResponse,
    summary="Complete meeting",
    description="Mark a meeting and its linked session as completed and store final insights.",
)
def complete_meeting(
    meeting_id: UUID,
    payload: Optional[MeetingCompleteRequest] = Body(default=None),
    client: Client = Depends(get_db_client),
) -> MeetingResponse:
    return meeting_service.complete_meeting(client, meeting_id, payload)
