"""Supabase-backed daily planning and the 9 PM Asia/Kolkata scheduler."""
from __future__ import annotations

from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

IST = ZoneInfo("Asia/Kolkata")


def build_tomorrow_plan(target: date | None = None) -> dict:
    from app.database import get_supabase_client
    from app.services.planner_service import get_plan_for_date
    try:
        from business_config import get_business_config
    except ImportError:
        from backend.business_config import get_business_config

    target = target or (datetime.now(IST).date() + timedelta(days=1))
    client = get_supabase_client()
    response = get_plan_for_date(client, target)
    occupied = []
    items = []
    for entry in response.items:
        row = entry.model_dump(mode="json")
        items.append(row)
        if entry.scheduled_at and entry.end_time:
            occupied.append((entry.scheduled_at.astimezone(IST), entry.end_time.astimezone(IST)))

    cfg = get_business_config()
    day_hours = cfg["hours"].get(target.strftime("%a").lower())
    free_slots = []
    if day_hours and target.isoformat() not in cfg.get("holidays", []):
        cursor = datetime.combine(target, time.fromisoformat(day_hours["open"]), tzinfo=IST)
        closing = datetime.combine(target, time.fromisoformat(day_hours["close"]), tzinfo=IST)
        step = timedelta(minutes=cfg["slot_minutes"])
        while cursor + step <= closing:
            end = cursor + step
            if cursor > datetime.now(IST) + timedelta(minutes=30) and not any(start < end and finish > cursor for start, finish in occupied):
                free_slots.append(cursor.strftime("%H:%M"))
            cursor = end

    appointment_items = [item for item in response.items if item.scheduled_at]
    clashes = []
    for index, item in enumerate(appointment_items):
        for other in appointment_items[index + 1:]:
            if item.scheduled_at < other.end_time and item.end_time > other.scheduled_at:
                clashes.append({"first": item.title, "second": other.title, "at": item.scheduled_at.astimezone(IST).strftime("%H:%M")})

    plan = {
        "date": target.isoformat(),
        "priority_order": items,
        "items": items,
        "appointments_count": response.appointments_count,
        "open_action_items_count": response.open_action_items_count,
        "clash_warnings": clashes,
        "free_slots": free_slots,
        "created_at": datetime.now(IST).isoformat(),
    }
    client.table("daily_plans").upsert({"plan_date": target.isoformat(), "plan": plan}).execute()
    return plan


def start_scheduler():
    from apscheduler.schedulers.background import BackgroundScheduler

    scheduler = BackgroundScheduler(timezone=IST)
    scheduler.add_job(build_tomorrow_plan, "cron", hour=21, minute=0, id="kavi_tomorrow_plan", replace_existing=True)
    scheduler.start()
    return scheduler
