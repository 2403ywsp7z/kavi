"""Supabase-backed, business-hours-aware voice agent tools."""
from __future__ import annotations

import re
from datetime import date as date_type, datetime, time, timedelta
from typing import Any
from zoneinfo import ZoneInfo

try:
    from .business_config import get_business_config
except ImportError:
    from business_config import get_business_config

IST = ZoneInfo("Asia/Kolkata")


def _client():
    from app.database import get_supabase_client
    return get_supabase_client()


def _day(value: str) -> date_type:
    try:
        parsed = date_type.fromisoformat(value)
    except (TypeError, ValueError) as exc:
        raise ValueError("Date must use YYYY-MM-DD format.") from exc
    if parsed.isoformat() != value or parsed < datetime.now(IST).date():
        raise ValueError("Date must be today or later in YYYY-MM-DD format.")
    return parsed


def _hours(day: date_type) -> tuple[time, time]:
    config = get_business_config()
    if day.isoformat() in config.get("holidays", []):
        raise ValueError("Kavi is closed on that date.")
    key = day.strftime("%a").lower()
    hours = config["hours"].get(key)
    if not hours:
        raise ValueError("Kavi is closed on that day. Please choose Monday through Saturday.")
    return time.fromisoformat(hours["open"]), time.fromisoformat(hours["close"])


def _nearest_open_slots(day: date_type, limit: int = 3) -> list[dict[str, str]]:
    options = []
    for offset in range(0, 15):
        candidate = day + timedelta(days=offset)
        try:
            options.extend(_free_slots(candidate))
        except ValueError:
            continue
        if len(options) >= limit:
            break
    return options[:limit]


def _intervals(day: date_type) -> list[tuple[datetime, datetime]]:
    client = _client()
    start = datetime.combine(day, time.min, tzinfo=IST).astimezone(ZoneInfo("UTC"))
    end = datetime.combine(day + timedelta(days=1), time.min, tzinfo=IST).astimezone(ZoneInfo("UTC"))
    result = (client.table("appointments").select("start_time,end_time")
              .eq("status", "booked").lt("start_time", end.isoformat())
              .gt("end_time", start.isoformat()).execute())
    return [(datetime.fromisoformat(row["start_time"].replace("Z", "+00:00")).astimezone(IST),
             datetime.fromisoformat(row["end_time"].replace("Z", "+00:00")).astimezone(IST)) for row in result.data or []]


def _free_slots(day: date_type) -> list[dict[str, str]]:
    opened, closed = _hours(day)
    cursor = datetime.combine(day, opened, tzinfo=IST)
    closing = datetime.combine(day, closed, tzinfo=IST)
    now_limit = datetime.now(IST) + timedelta(minutes=30)
    duration = timedelta(minutes=get_business_config()["slot_minutes"])
    intervals = _intervals(day)
    slots = []
    while cursor + duration <= closing:
        end = cursor + duration
        if cursor >= now_limit and not any(start < end and finish > cursor for start, finish in intervals):
            slots.append({"start_time": cursor.isoformat(), "end_time": end.isoformat()})
        cursor += duration
    return slots


def check_availability(date: str) -> dict[str, Any]:
    day = _day(date)
    try:
        slots = _free_slots(day)
        return {"date": day.isoformat(), "closed": False, "available_slots": slots, "nearest_3_free_slots": slots[:3]}
    except ValueError:
        nearest = _nearest_open_slots(day + timedelta(days=1))
        return {"date": day.isoformat(), "closed": True, "available_slots": [], "nearest_3_free_slots": nearest}


def book_appointment(name: str, date: str, time: str, service: str, contact: str = "", session_id: str = "") -> dict[str, Any]:
    from app.schemas.appointment import AppointmentCreate
    from app.services.appointment_service import create_appointment

    day = _day(date)
    start_time = time.strip() if isinstance(time, str) else ""
    if not re.fullmatch(r"\d{2}:\d{2}", start_time):
        raise ValueError("Time must use 24-hour HH:MM format.")
    start = datetime.combine(day, time_type(start_time), tzinfo=IST)
    config = get_business_config()
    duration = next((item["duration_min"] for item in config["services"] if item["name"].casefold() == (service or "").strip().casefold()), None)
    if duration is None:
        raise ValueError("Please choose one of the listed services: " + ", ".join(item["name"] for item in config["services"]))
    try:
        opened, closed = _hours(day)
    except ValueError as exc:
        suggestions = _nearest_open_slots(day + timedelta(days=1))
        labels = ", ".join(datetime.fromisoformat(row["start_time"]).strftime("%a %d %b %H:%M") for row in suggestions) or "none"
        raise ValueError(f"{exc} Nearest free slots: {labels}") from exc
    end = start + timedelta(minutes=duration)
    if start.time() < opened or end.time() > closed or (end.date() != day):
        raise ValueError("That service does not fit inside business hours. Please choose another time.")
    if start < datetime.now(IST) + timedelta(minutes=30):
        raise ValueError("Bookings must be at least 30 minutes from now.")
    clean_name = (name or "").strip()
    if not 2 <= len(clean_name) <= 120:
        raise ValueError("Name must be between 2 and 120 characters.")
    if not re.fullmatch(r"\+?[0-9\s\-()]{7,20}", (contact or "").strip()) or len(re.sub(r"\D", "", contact)) not in range(7, 16):
        raise ValueError("Please provide a valid phone number for the booking.")
    available = _free_slots(day)
    if not any(row["start_time"] == start.isoformat() for row in available):
        nearest = sorted(available, key=lambda row: abs((datetime.fromisoformat(row["start_time"]) - start).total_seconds()))[:3]
        choices = ", ".join(datetime.fromisoformat(row["start_time"]).strftime("%H:%M") for row in nearest) or "none"
        raise ValueError(f"That slot is not available. Nearest free slots: {choices}")
    payload = AppointmentCreate(customer_name=clean_name, contact=contact.strip(), start_time=start.astimezone(ZoneInfo("UTC")), end_time=end.astimezone(ZoneInfo("UTC")), notes=service)
    result = create_appointment(_client(), payload)
    return {"id": str(result.id), "booking_ref": result.reference_code, "name": result.customer_name, "date": day.isoformat(), "time": start.strftime("%H:%M"), "service": service, "status": result.status}


def time_type(value: str) -> time:
    try:
        parsed = time.fromisoformat(value)
    except ValueError as exc:
        raise ValueError("Time must use 24-hour HH:MM format.") from exc
    if parsed.minute not in (0, 30) or parsed.second or parsed.microsecond:
        raise ValueError("Appointments must start on a 30-minute boundary.")
    return parsed


def reschedule(id: str, date: str, time: str, session_id: str = "") -> dict[str, Any]:
    from app.schemas.appointment import AppointmentReschedule
    from app.services.appointment_service import reschedule_appointment
    day = _day(date)
    slot = time_type(time)
    start = datetime.combine(day, slot, tzinfo=IST)
    if not any(row["start_time"] == start.isoformat() for row in _free_slots(day)):
        raise ValueError("That slot is unavailable. Free options: " + ", ".join(datetime.fromisoformat(item["start_time"]).strftime("%H:%M") for item in _free_slots(day)[:3]))
    result = reschedule_appointment(_client(), __import__("uuid").UUID(str(id)), AppointmentReschedule(start_time=start.astimezone(ZoneInfo("UTC")), end_time=(start + timedelta(minutes=30)).astimezone(ZoneInfo("UTC"))))
    return {"id": str(result.id), "date": day.isoformat(), "time": slot.strftime("%H:%M"), "status": result.status}


def cancel(id: str, session_id: str = "") -> dict[str, Any]:
    from app.services.appointment_service import cancel_appointment
    result = cancel_appointment(_client(), __import__("uuid").UUID(str(id)))
    return {"id": str(result.id), "booking_ref": result.reference_code, "status": result.status}


def get_faq(topic: str) -> dict[str, str]:
    from app.services.faq_service import search_faqs
    key = (topic or "").strip()
    if not key:
        raise ValueError("FAQ topic is required.")
    result = search_faqs(_client(), q=key, limit=3)
    if result.items:
        return {"topic": key, "answer": result.items[0].answer}
    cfg = get_business_config()
    if any(word in key.casefold() for word in ("hour", "open", "close")):
        return {"topic": key, "answer": "We are open Monday through Saturday, 9 AM to 6 PM India time. Sunday is closed."}
    return {"topic": key, "answer": f"I don't have that information yet. Please contact the team at {cfg['support_phone']} or {cfg['support_email']}."}


def request_human_handoff(reason: str, session_id: str, summary: str = "", name: str | None = None,
                          phone: str | None = None, preferred_time: str | None = None) -> dict[str, Any]:
    from app.schemas.handoff import HandoffCreate
    from app.services.handoff_service import create_handoff
    result = create_handoff(_client(), HandoffCreate(session_id=session_id, reason=reason,
        summary=summary or "The user requested a human handoff during a Kavi conversation.",
        name=name, phone=phone, preferred_time=preferred_time))
    return {"id": str(result.id), "status": result.status}
