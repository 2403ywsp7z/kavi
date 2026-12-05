from __future__ import annotations

from datetime import date, datetime
from typing import List, Literal, Optional

from pydantic import BaseModel


class PlannerEntry(BaseModel):
    entry_type: Literal["appointment", "action_item"]
    source_id: str
    title: str
    scheduled_at: Optional[datetime] = None
    end_time: Optional[datetime] = None
    due_date: Optional[str] = None
    priority: Literal["high", "medium", "low"] = "medium"
    owner: Optional[str] = None
    reference_code: Optional[str] = None
    status: str


class DailyPlannerResponse(BaseModel):
    target_date: date
    appointments_count: int
    open_action_items_count: int
    items: List[PlannerEntry]
