from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from supabase import Client

from app.database import get_db_client
from app.schemas.faq import FAQCreate, FAQListResponse, FAQResponse
from app.services import faq_service

router = APIRouter(prefix="/api/v1/faqs", tags=["FAQs"])


@router.get(
    "",
    response_model=FAQListResponse,
    summary="List FAQs",
    description="Retrieve persisted FAQ records from Supabase with optional tag filtering.",
)
def list_faqs(
    tag: Optional[str] = Query(default=None, max_length=40),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    client: Client = Depends(get_db_client),
) -> FAQListResponse:
    return faq_service.list_faqs(client, tag=tag, limit=limit, offset=offset)


@router.post(
    "",
    response_model=FAQResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create FAQ entry",
    description="Store a validated FAQ question, answer, and normalized tags in Supabase.",
)
def create_faq(
    payload: FAQCreate,
    client: Client = Depends(get_db_client),
) -> FAQResponse:
    return faq_service.create_faq(client, payload)


@router.get(
    "/search",
    response_model=FAQListResponse,
    summary="Search FAQs",
    description="Search real FAQ database rows matching query terms and optional tags.",
)
def search_faqs(
    q: str = Query(..., min_length=1, max_length=200),
    tag: Optional[str] = Query(default=None, max_length=40),
    limit: int = Query(default=20, ge=1, le=100),
    client: Client = Depends(get_db_client),
) -> FAQListResponse:
    return faq_service.search_faqs(client, q=q, tag=tag, limit=limit)
