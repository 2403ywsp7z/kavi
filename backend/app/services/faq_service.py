from __future__ import annotations

import logging
from typing import Optional

from supabase import Client

from app.core.exceptions import ConflictError, DatabaseUnavailableError
from app.core.security import escape_like_pattern
from app.schemas.faq import FAQCreate, FAQListResponse, FAQResponse

logger = logging.getLogger("kavi.services.faqs")


def list_faqs(
    client: Client,
    *,
    tag: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
) -> FAQListResponse:
    try:
        query = client.table("faqs").select("*", count="exact")
        if tag:
            query = query.contains("tags", [tag.strip().lower()])
        result = query.order("created_at", desc=True).range(offset, offset + limit - 1).execute()
        rows = result.data or []
        total = result.count if result.count is not None else len(rows)
        return FAQListResponse(items=[FAQResponse(**row) for row in rows], total=total)
    except Exception as exc:
        logger.error("Failed to list FAQs: %s", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to retrieve FAQs from Supabase.") from exc


def create_faq(client: Client, payload: FAQCreate) -> FAQResponse:
    record = {
        "question": payload.question,
        "answer": payload.answer,
        "tags": payload.tags,
    }
    try:
        result = client.table("faqs").insert(record).execute()
        if not result.data:
            raise DatabaseUnavailableError("Supabase did not return created FAQ.")
        return FAQResponse(**result.data[0])
    except Exception as exc:
        msg = str(exc).lower()
        if "23505" in msg or "faqs_unique_question" in msg:
            raise ConflictError("An FAQ with this question already exists.") from exc
        logger.error("Failed to create FAQ: %s", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to create FAQ in Supabase.") from exc


def search_faqs(
    client: Client,
    *,
    q: str,
    tag: Optional[str] = None,
    limit: int = 20,
) -> FAQListResponse:
    safe_q = escape_like_pattern(q.strip())
    if not safe_q:
        return FAQListResponse(items=[], total=0)

    try:
        query = client.table("faqs").select("*", count="exact")
        query = query.or_(f"question.ilike.%{safe_q}%,answer.ilike.%{safe_q}%")
        if tag:
            query = query.contains("tags", [tag.strip().lower()])
        result = query.order("created_at", desc=True).limit(limit).execute()
        rows = result.data or []
        total = result.count if result.count is not None else len(rows)
        return FAQListResponse(items=[FAQResponse(**row) for row in rows], total=total)
    except Exception as exc:
        logger.error("FAQ search failed: %s", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to search FAQs in Supabase.") from exc
