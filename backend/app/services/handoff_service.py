from __future__ import annotations

import logging
from typing import Optional
from uuid import UUID

from supabase import Client

from app.core.exceptions import DatabaseUnavailableError, NotFoundError
from app.schemas.handoff import HandoffCreate, HandoffResponse

log = logging.getLogger("kavi.services.handoffs")


def create_handoff(client: Client, payload: HandoffCreate) -> HandoffResponse:
    try:
        result = client.table("handoffs").insert(payload.model_dump(mode="json")).execute()
        if not result.data:
            raise DatabaseUnavailableError("Supabase did not return the saved handoff.")
        return HandoffResponse(**result.data[0])
    except DatabaseUnavailableError:
        raise
    except Exception as exc:
        log.error("Handoff save failed (%s)", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to save the handoff in Supabase. Apply the handoff migration.") from exc


def list_handoffs(client: Client, *, status: Optional[str] = "open", limit: int = 100) -> list[HandoffResponse]:
    try:
        query = client.table("handoffs").select("*")
        if status:
            query = query.eq("status", status)
        result = query.order("created_at", desc=True).limit(limit).execute()
        return [HandoffResponse(**row) for row in (result.data or [])]
    except Exception as exc:
        log.error("Handoff list failed (%s)", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to load human handoffs from Supabase.") from exc


def update_handoff(client: Client, handoff_id: UUID, status: str) -> HandoffResponse:
    try:
        result = client.table("handoffs").update({"status": status}).eq("id", str(handoff_id)).execute()
        if not result.data:
            raise NotFoundError("Handoff was not found.")
        return HandoffResponse(**result.data[0])
    except NotFoundError:
        raise
    except Exception as exc:
        log.error("Handoff update failed (%s)", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to update the handoff in Supabase.") from exc


def update_handoff_callback(client: Client, handoff_id: UUID, *, name: str, phone: str, preferred_time: str) -> HandoffResponse:
    try:
        result = client.table("handoffs").update({"name": name, "phone": phone, "preferred_time": preferred_time}).eq("id", str(handoff_id)).execute()
        if not result.data:
            raise NotFoundError("Handoff was not found.")
        return HandoffResponse(**result.data[0])
    except NotFoundError:
        raise
    except Exception as exc:
        log.error("Handoff callback details save failed (%s)", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to save callback details in Supabase.") from exc


def complete_callback(client: Client, handoff_id: UUID, *, name: str, phone: str, preferred_time: str) -> HandoffResponse:
    return update_handoff_callback(client, handoff_id, name=name, phone=phone, preferred_time=preferred_time)
