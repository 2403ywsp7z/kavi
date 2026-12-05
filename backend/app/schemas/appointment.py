from __future__ import annotations

import re
from datetime import date, datetime, timezone
from typing import List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator

from app.core.security import sanitize_text

_EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$")
_PHONE_RE = re.compile(r"^\+?[0-9\s\-\(\)]{7,20}$")


def _normalize_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _validate_contact_string(value: str) -> str:
    cleaned = sanitize_text(value)
    digits = re.sub(r"\D", "", cleaned)
    if _EMAIL_RE.match(cleaned) or (_PHONE_RE.match(cleaned) and 7 <= len(digits) <= 15):
        return cleaned
    raise ValueError("Contact must be a valid email address or phone number.")


class AppointmentCreate(BaseModel):
    customer_name: str = Field(..., min_length=2, max_length=120)
    contact: str = Field(..., min_length=3, max_length=160)
    start_time: datetime
    end_time: datetime
    notes: Optional[str] = Field(default=None, max_length=1000)

    @field_validator("customer_name")
    @classmethod
    def validate_customer_name(cls, v: str) -> str:
        cleaned = sanitize_text(v)
        if len(cleaned) < 2:
            raise ValueError("Customer name must contain at least 2 non-space characters.")
        return cleaned

    @field_validator("contact")
    @classmethod
    def validate_contact(cls, v: str) -> str:
        return _validate_contact_string(v)

    @field_validator("notes")
    @classmethod
    def validate_notes(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = sanitize_text(v)
        return cleaned or None

    @model_validator(mode="after")
    def validate_time_window(self) -> "AppointmentCreate":
        self.start_time = _normalize_utc(self.start_time)
        self.end_time = _normalize_utc(self.end_time)
        now_utc = datetime.now(timezone.utc)
        if self.start_time <= now_utc:
            raise ValueError("Appointment start_time must be in the future.")
        if self.end_time <= self.start_time:
            raise ValueError("Appointment end_time must be after start_time.")
        return self


class AppointmentReschedule(BaseModel):
    start_time: datetime
    end_time: datetime
    notes: Optional[str] = Field(default=None, max_length=1000)

    @field_validator("notes")
    @classmethod
    def validate_notes(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = sanitize_text(v)
        return cleaned or None

    @model_validator(mode="after")
    def validate_time_window(self) -> "AppointmentReschedule":
        self.start_time = _normalize_utc(self.start_time)
        self.end_time = _normalize_utc(self.end_time)
        now_utc = datetime.now(timezone.utc)
        if self.start_time <= now_utc:
            raise ValueError("Rescheduled start_time must be in the future.")
        if self.end_time <= self.start_time:
            raise ValueError("Rescheduled end_time must be after start_time.")
        return self


class AppointmentResponse(BaseModel):
    id: UUID
    reference_code: str
    customer_name: str
    contact: str
    start_time: datetime
    end_time: datetime
    status: Literal["booked", "cancelled"]
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class AppointmentListResponse(BaseModel):
    items: List[AppointmentResponse]
    total: int


class AvailabilityWindow(BaseModel):
    start_time: datetime
    end_time: datetime


class AppointmentAvailabilityResponse(BaseModel):
    target_date: date
    slot_minutes: int
    booked_intervals: List[AvailabilityWindow]
    available_slots: List[AvailabilityWindow]
