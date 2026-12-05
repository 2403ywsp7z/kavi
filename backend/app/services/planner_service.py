from __future__ import annotations

import logging
from datetime import date, datetime, time, timedelta, timezone
from typing import List, Tuple
from zoneinfo import ZoneInfo

from supabase import Client

from app.core.exceptions import DatabaseUnavailableError
from app.schemas.planner import DailyPlannerResponse, PlannerEntry

logger = logging.getLogger("kavi.services.planner")
IST = ZoneInfo("Asia/Kolkata")

_PRIORITY_RANK = {"high": 0, "medium": 1, "low": 2}


def _parse_dt(value: object) -> datetime:
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def get_plan_for_date(client: Client, target_date: date) -> DailyPlannerResponse:
    # Planner dates are business-local calendar dates, not UTC dates.
    day_start = datetime.combine(target_date, time.min, tzinfo=IST)
    day_end = day_start + timedelta(days=1)

    try:
        apt_result = (
            client.table("appointments")
            .select("id,reference_code,customer_name,start_time,end_time,status")
            .eq("status", "booked")
            .lt("start_time", day_end.isoformat())
            .gt("end_time", day_start.isoformat())
            .order("start_time", desc=False)
            .execute()
        )
        mtg_result = (
            client.table("meetings")
            .select("id,title,action_items,created_at")
            .order("created_at", desc=False)
            .execute()
        )
    except Exception as exc:
        logger.error("Planner query failed: %s", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to load daily planner data from Supabase.") from exc

    entries: List[PlannerEntry] = []

    apt_rows = apt_result.data or []
    for apt in apt_rows:
        entries.append(
            PlannerEntry(
                entry_type="appointment",
                source_id=str(apt["id"]),
                title=f"Appointment: {apt['customer_name']}",
                scheduled_at=_parse_dt(apt["start_time"]),
                end_time=_parse_dt(apt["end_time"]),
                priority="high",
                reference_code=apt.get("reference_code"),
                status=apt.get("status", "booked"),
            )
        )

    open_action_count = 0
    for mtg in mtg_result.data or []:
        items = mtg.get("action_items") or []
        if not isinstance(items, list):
            continue
        for idx, item in enumerate(items):
            if not isinstance(item, dict):
                continue
            status = str(item.get("status", "open")).lower()
            if status == "completed":
                continue
            task = str(item.get("task", "")).strip()
            if not task:
                continue
            due = item.get("due_date")
            # Include open items due on target_date or without a date constraint yet.
            if due and str(due)[:10] != target_date.isoformat():
                continue
            prio = str(item.get("priority", "medium")).lower()
            if prio not in _PRIORITY_RANK:
                prio = "medium"
            open_action_count += 1
            entries.append(
                PlannerEntry(
                    entry_type="action_item",
                    source_id=f"{mtg['id']}:{item.get('id') or idx}",
                    title=task,
                    scheduled_at=None,
                    due_date=str(due) if due else None,
                    priority=prio,
                    owner=item.get("owner"),
                    status=status,
                )
            )

    def _sort_key(entry: PlannerEntry) -> Tuple[int, str, int]:
        if entry.scheduled_at is not None:
            return (0, entry.scheduled_at.isoformat(), 0)
        due_str = entry.due_date or "9999-12-31"
        return (1, due_str, _PRIORITY_RANK.get(entry.priority, 1))

    entries.sort(key=_sort_key)

    return DailyPlannerResponse(
        target_date=target_date,
        appointments_count=len(apt_rows),
        open_action_items_count=open_action_count,
        items=entries,
    )
