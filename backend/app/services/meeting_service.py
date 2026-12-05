from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any, Dict, Optional
from uuid import UUID

from supabase import Client

from app.core.exceptions import ConflictError, DatabaseUnavailableError, NotFoundError
from app.schemas.meeting import (
    MeetingCompleteRequest,
    MeetingCreate,
    MeetingListResponse,
    MeetingResponse,
    MeetingUpdate,
)

logger = logging.getLogger("kavi.services.meetings")


def _ensure_session_for_meeting(client: Client, payload: MeetingCreate) -> Optional[str]:
    if payload.session_id is not None:
        return str(payload.session_id)

    session_row = {
        "mode": "meeting",
        "language_detected": payload.language_detected or "en",
        "status": "active",
    }
    res = client.table("sessions").insert(session_row).execute()
    if res.data and len(res.data) > 0:
        return str(res.data[0]["id"])
    return None


def create_meeting(client: Client, payload: MeetingCreate) -> MeetingResponse:
    try:
        session_id = _ensure_session_for_meeting(client, payload)
        record = {
            "session_id": session_id,
            "title": payload.title,
            "status": "in_progress",
            "transcript": [entry.model_dump() for entry in payload.transcript],
            "summary": payload.summary,
            "decisions": payload.decisions,
            "action_items": [item.model_dump() for item in payload.action_items],
        }
        result = client.table("meetings").insert(record).execute()
        if not result.data:
            raise DatabaseUnavailableError("Supabase did not return created meeting.")
        return MeetingResponse(**result.data[0])
    except DatabaseUnavailableError:
        raise
    except Exception as exc:
        logger.error("Failed to create meeting: %s", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to create meeting in Supabase.") from exc


def list_meetings(
    client: Client,
    *,
    status: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
) -> MeetingListResponse:
    try:
        query = client.table("meetings").select("*", count="exact")
        if status:
            query = query.eq("status", status)
        result = query.order("created_at", desc=True).range(offset, offset + limit - 1).execute()
        rows = result.data or []
        total = result.count if result.count is not None else len(rows)
        return MeetingListResponse(items=[MeetingResponse(**row) for row in rows], total=total)
    except Exception as exc:
        logger.error("Failed to list meetings: %s", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to retrieve meetings from Supabase.") from exc


def get_meeting(client: Client, meeting_id: UUID) -> MeetingResponse:
    try:
        result = (
            client.table("meetings").select("*").eq("id", str(meeting_id)).limit(1).execute()
        )
    except Exception as exc:
        logger.error("Failed to fetch meeting: %s", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to retrieve meeting from Supabase.") from exc

    if not result.data:
        raise NotFoundError(f"Meeting {meeting_id} was not found.")
    return MeetingResponse(**result.data[0])


def update_meeting(client: Client, meeting_id: UUID, payload: MeetingUpdate) -> MeetingResponse:
    get_meeting(client, meeting_id)
    update_data: Dict[str, Any] = {}
    if payload.title is not None:
        update_data["title"] = payload.title
    if payload.transcript is not None:
        update_data["transcript"] = [entry.model_dump() for entry in payload.transcript]
    if payload.summary is not None:
        update_data["summary"] = payload.summary
    if payload.decisions is not None:
        update_data["decisions"] = payload.decisions
    if payload.action_items is not None:
        update_data["action_items"] = [item.model_dump() for item in payload.action_items]

    if not update_data:
        return get_meeting(client, meeting_id)

    try:
        result = (
            client.table("meetings").update(update_data).eq("id", str(meeting_id)).execute()
        )
        if not result.data:
            raise NotFoundError(f"Meeting {meeting_id} was not found.")
        return MeetingResponse(**result.data[0])
    except NotFoundError:
        raise
    except Exception as exc:
        logger.error("Failed to update meeting: %s", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to update meeting in Supabase.") from exc


def complete_meeting(
    client: Client, meeting_id: UUID, payload: Optional[MeetingCompleteRequest] = None
) -> MeetingResponse:
    existing = get_meeting(client, meeting_id)
    if existing.status == "completed":
        raise ConflictError("Meeting is already completed.")

    now_iso = datetime.now(timezone.utc).isoformat()
    update_data: Dict[str, Any] = {
        "status": "completed",
        "ended_at": now_iso,
    }
    if payload is not None:
        if payload.transcript is not None:
            update_data["transcript"] = [entry.model_dump() for entry in payload.transcript]
        if payload.summary is not None:
            update_data["summary"] = payload.summary
        if payload.decisions is not None:
            update_data["decisions"] = payload.decisions
        if payload.action_items is not None:
            update_data["action_items"] = [item.model_dump() for item in payload.action_items]

    try:
        result = (
            client.table("meetings").update(update_data).eq("id", str(meeting_id)).execute()
        )
        if not result.data:
            raise NotFoundError(f"Meeting {meeting_id} was not found.")
        if existing.session_id is not None:
            client.table("sessions").update({"status": "completed", "ended_at": now_iso}).eq(
                "id", str(existing.session_id)
            ).execute()
        return MeetingResponse(**result.data[0])
    except NotFoundError:
        raise
    except Exception as exc:
        logger.error("Failed to complete meeting: %s", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to complete meeting in Supabase.") from exc
