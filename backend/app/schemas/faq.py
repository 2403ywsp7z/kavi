from __future__ import annotations

from datetime import datetime
from typing import List
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.core.security import sanitize_text


class FAQCreate(BaseModel):
    question: str = Field(..., min_length=3, max_length=500)
    answer: str = Field(..., min_length=1, max_length=4000)
    tags: List[str] = Field(default_factory=list, max_length=15)

    @field_validator("question", "answer")
    @classmethod
    def clean_text(cls, v: str) -> str:
        cleaned = sanitize_text(v)
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned

    @field_validator("tags")
    @classmethod
    def clean_tags(cls, tags: List[str]) -> List[str]:
        normalized: List[str] = []
        seen = set()
        for tag in tags:
            t = sanitize_text(tag).lower()
            if t and t not in seen:
                seen.add(t)
                normalized.append(t[:40])
        return normalized


class FAQResponse(BaseModel):
    id: UUID
    question: str
    answer: str
    tags: List[str]
    created_at: datetime


class FAQListResponse(BaseModel):
    items: List[FAQResponse]
    total: int
