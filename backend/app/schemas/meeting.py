from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.core.security import sanitize_text


class TranscriptEntry(BaseModel):
    id: Optional[str] = None
    speaker: str = Field(..., min_length=1, max_length=80)
    role: Literal["user", "assistant"] = "user"
    timestamp: str = Field(default="00:00:00", max_length=32)
    text: str = Field(..., min_length=1, max_length=4000)

    @field_validator("speaker", "text")
    @classmethod
    def clean_fields(cls, v: str) -> str:
        cleaned = sanitize_text(v)
        if not cleaned:
            raise ValueError("Transcript field cannot be empty.")
        return cleaned


class ActionItem(BaseModel):
    id: Optional[str] = None
    task: str = Field(..., min_length=1, max_length=500)
    owner: str = Field(default="Unassigned", max_length=120)
    due_date: Optional[str] = Field(default=None, max_length=40)
    priority: Literal["high", "medium", "low"] = "medium"
    status: Literal["open", "completed"] = "open"

    @field_validator("task", "owner")
    @classmethod
    def clean_text(cls, v: str) -> str:
        return sanitize_text(v)


class MeetingSummary(BaseModel):
    overview: str = Field(default="", max_length=4000)
    key_points: List[str] = Field(default_factory=list)


class MeetingCreate(BaseModel):
    title: str = Field(default="Untitled Meeting", min_length=1, max_length=200)
    session_id: Optional[UUID] = None
    language_detected: Optional[Literal["en", "hi-en", "hi"]] = "en"
    transcript: List[TranscriptEntry] = Field(default_factory=list)
    summary: Dict[str, Any] = Field(default_factory=dict)
    decisions: List[str] = Field(default_factory=list)
    action_items: List[ActionItem] = Field(default_factory=list)

    @field_validator("title")
    @classmethod
    def clean_title(cls, v: str) -> str:
        cleaned = sanitize_text(v)
        if not cleaned:
            raise ValueError("Meeting title cannot be empty.")
        return cleaned


class MeetingUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    transcript: Optional[List[TranscriptEntry]] = None
    summary: Optional[Dict[str, Any]] = None
    decisions: Optional[List[str]] = None
    action_items: Optional[List[ActionItem]] = None

    @field_validator("title")
    @classmethod
    def clean_title(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = sanitize_text(v)
        if not cleaned:
            raise ValueError("Meeting title cannot be empty.")
        return cleaned


class MeetingCompleteRequest(BaseModel):
    transcript: Optional[List[TranscriptEntry]] = None
    summary: Optional[Dict[str, Any]] = None
    decisions: Optional[List[str]] = None
    action_items: Optional[List[ActionItem]] = None


class MeetingResponse(BaseModel):
    id: UUID
    session_id: Optional[UUID] = None
    title: str
    status: Literal["in_progress", "completed"]
    transcript: List[Dict[str, Any]]
    summary: Dict[str, Any]
    decisions: List[str]
    action_items: List[Dict[str, Any]]
    started_at: datetime
    ended_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


class MeetingListResponse(BaseModel):
    items: List[MeetingResponse]
    total: int
