from __future__ import annotations

from datetime import datetime
from typing import Literal, Optional
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.core.security import sanitize_text


class HandoffCreate(BaseModel):
    session_id: Optional[UUID] = None
    reason: str = Field(min_length=2, max_length=500)
    summary: str = Field(min_length=2, max_length=3000)
    name: Optional[str] = Field(default=None, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=32)
    preferred_time: Optional[str] = Field(default=None, max_length=160)

    @field_validator("reason", "summary")
    @classmethod
    def clean_required(cls, value: str) -> str:
        value = sanitize_text(value)
        if not value:
            raise ValueError("This field is required.")
        return value

    @field_validator("name", "phone", "preferred_time")
    @classmethod
    def clean_optional(cls, value: Optional[str]) -> Optional[str]:
        return sanitize_text(value) if value else value


class HandoffStatusUpdate(BaseModel):
    status: Literal["open", "in_progress", "resolved"]


class HandoffResponse(BaseModel):
    id: UUID
    session_id: Optional[UUID] = None
    reason: str
    summary: str
    name: Optional[str] = None
    phone: Optional[str] = None
    preferred_time: Optional[str] = None
    status: Literal["open", "in_progress", "resolved"]
    created_at: datetime
