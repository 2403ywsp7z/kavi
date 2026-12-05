from __future__ import annotations

import logging
import secrets
import string
from datetime import date, datetime, time, timedelta, timezone
from typing import Any, Dict, List, Optional
from uuid import UUID
from zoneinfo import ZoneInfo

from supabase import Client

from app.core.exceptions import ConflictError, DatabaseUnavailableError, NotFoundError, ValidationDomainError
from app.core.security import escape_like_pattern
from app.schemas.appointment import (
    AppointmentAvailabilityResponse,
    AppointmentCreate,
    AppointmentListResponse,
    AppointmentReschedule,
    AppointmentResponse,
    AvailabilityWindow,
)

logger = logging.getLogger("kavi.services.appointments")
IST = ZoneInfo("Asia/Kolkata")


def _validate_business_window(start_time: datetime, end_time: datetime, service_name: str | None = None) -> None:
    try:
        try:
            from business_config import get_business_config
        except ImportError:
            from backend.business_config import get_business_config
        cfg = get_business_config()
        local_start, local_end = start_time.astimezone(IST), end_time.astimezone(IST)
        if local_start.date().isoformat() in cfg.get("holidays", []):
            raise ValidationDomainError("Kavi is closed on that date.")
        hours = cfg["hours"].get(local_start.strftime("%a").lower())
        if not hours:
            raise ValidationDomainError("Kavi is closed on that day.")
        opened, closed = time.fromisoformat(hours["open"]), time.fromisoformat(hours["close"])
        if local_start.time().replace(tzinfo=None) < opened or local_end.time().replace(tzinfo=None) > closed or local_end.date() != local_start.date():
            raise ValidationDomainError("Appointment must fit within business hours.")
        if local_start.minute % cfg["slot_minutes"] != 0 or local_start.second or local_start.microsecond:
            raise ValidationDomainError(f"Appointments must start on a {cfg['slot_minutes']}-minute boundary.")
        if start_time < datetime.now(timezone.utc) + timedelta(minutes=30):
            raise ValidationDomainError("Bookings must be at least 30 minutes in the future.")
        if service_name:
            service = next((row for row in cfg["services"] if row["name"].casefold() == service_name.strip().casefold()), None)
            if service and (local_end - local_start).total_seconds() != service["duration_min"] * 60:
                raise ValidationDomainError(f"{service['name']} requires {service['duration_min']} minutes.")
    except ValidationDomainError:
        raise
    except Exception as exc:
        raise ValidationDomainError("Business schedule configuration is unavailable.") from exc

_REF_ALPHABET = string.ascii_uppercase + string.digits


def _generate_reference_code() -> str:
    token = "".join(secrets.choice(_REF_ALPHABET) for _ in range(6))
    return f"KAVI-{token}"


def _is_overlap_db_error(exc: Exception) -> bool:
    msg = str(exc).lower()
    return "23p01" in msg or "appointments_no_overlap_active" in msg or "exclusion" in msg


def _is_unique_ref_error(exc: Exception) -> bool:
    msg = str(exc).lower()
    return "23505" in msg or "reference_code" in msg


def _parse_dt(value: Any) -> datetime:
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _has_overlapping_booked(
    client: Client,
    start_time: datetime,
    end_time: datetime,
    exclude_id: Optional[UUID] = None,
) -> bool:
    query = (
        client.table("appointments")
        .select("id")
        .eq("status", "booked")
        .lt("start_time", end_time.isoformat())
        .gt("end_time", start_time.isoformat())
    )
    if exclude_id is not None:
        query = query.neq("id", str(exclude_id))
    result = query.limit(1).execute()
    return bool(result.data)


def list_appointments(
    client: Client,
    *,
    status: Optional[str] = None,
    target_date: Optional[date] = None,
    search: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
) -> AppointmentListResponse:
    try:
        query = client.table("appointments").select("*", count="exact")
        if status:
            query = query.eq("status", status)
        if target_date:
            day_start = datetime.combine(target_date, time.min, tzinfo=timezone.utc)
            day_end = day_start + timedelta(days=1)
            query = query.lt("start_time", day_end.isoformat()).gt("end_time", day_start.isoformat())
        if search:
            safe_q = escape_like_pattern(search.strip())
            if safe_q:
                query = query.or_(f"customer_name.ilike.%{safe_q}%,reference_code.ilike.%{safe_q}%")

        result = query.order("start_time", desc=False).range(offset, offset + limit - 1).execute()
        rows = result.data or []
        total = result.count if result.count is not None else len(rows)
        return AppointmentListResponse(
            items=[AppointmentResponse(**row) for row in rows],
            total=total,
        )
    except Exception as exc:
        logger.error("Failed to list appointments: %s", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to retrieve appointments from Supabase.") from exc


def get_appointment(client: Client, appointment_id: UUID) -> AppointmentResponse:
    try:
        result = (
            client.table("appointments")
            .select("*")
            .eq("id", str(appointment_id))
            .limit(1)
            .execute()
        )
    except Exception as exc:
        logger.error("Failed to fetch appointment: %s", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to retrieve appointment from Supabase.") from exc

    if not result.data:
        raise NotFoundError(f"Appointment {appointment_id} was not found.")
    return AppointmentResponse(**result.data[0])


def create_appointment(client: Client, payload: AppointmentCreate) -> AppointmentResponse:
    _validate_business_window(payload.start_time, payload.end_time, payload.notes)
    # Application pre-check for fast feedback; DB GiST EXCLUDE constraint enforces atomicity.
    try:
        if _has_overlapping_booked(client, payload.start_time, payload.end_time):
            raise ConflictError("Requested time window overlaps with an existing booked appointment.")
    except ConflictError:
        raise
    except Exception as exc:
        logger.error("Overlap pre-check failed: %s", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to verify appointment availability.") from exc

    for _attempt in range(3):
        ref_code = _generate_reference_code()
        record = {
            "reference_code": ref_code,
            "customer_name": payload.customer_name,
            "contact": payload.contact,
            "start_time": payload.start_time.isoformat(),
            "end_time": payload.end_time.isoformat(),
            "status": "booked",
            "notes": payload.notes,
        }
        try:
            result = client.table("appointments").insert(record).execute()
            if not result.data:
                raise DatabaseUnavailableError("Supabase did not return created appointment.")
            return AppointmentResponse(**result.data[0])
        except Exception as exc:
            if _is_overlap_db_error(exc):
                raise ConflictError(
                    "Requested time window overlaps with an existing booked appointment."
                ) from exc
            if _is_unique_ref_error(exc):
                continue
            logger.error("Failed to insert appointment: %s", type(exc).__name__)
            raise DatabaseUnavailableError("Unable to save appointment in Supabase.") from exc

    raise ConflictError("Could not allocate a unique booking reference code. Please retry.")


def reschedule_appointment(
    client: Client, appointment_id: UUID, payload: AppointmentReschedule
) -> AppointmentResponse:
    existing = get_appointment(client, appointment_id)
    if existing.status == "cancelled":
        raise ConflictError("Cancelled appointments cannot be rescheduled.")
    _validate_business_window(payload.start_time, payload.end_time, existing.notes)

    try:
        if _has_overlapping_booked(
            client, payload.start_time, payload.end_time, exclude_id=appointment_id
        ):
            raise ConflictError(
                "Requested reschedule window overlaps with another booked appointment."
            )
    except ConflictError:
        raise
    except Exception as exc:
        logger.error("Reschedule overlap check failed: %s", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to verify reschedule availability.") from exc

    update_data: Dict[str, Any] = {
        "start_time": payload.start_time.isoformat(),
        "end_time": payload.end_time.isoformat(),
    }
    if payload.notes is not None:
        update_data["notes"] = payload.notes

    try:
        result = (
            client.table("appointments")
            .update(update_data)
            .eq("id", str(appointment_id))
            .eq("status", "booked")
            .execute()
        )
        if not result.data:
            raise ConflictError("Appointment state changed concurrently and could not be updated.")
        return AppointmentResponse(**result.data[0])
    except ConflictError:
        raise
    except Exception as exc:
        if _is_overlap_db_error(exc):
            raise ConflictError(
                "Requested reschedule window overlaps with another booked appointment."
            ) from exc
        logger.error("Failed to reschedule appointment: %s", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to reschedule appointment in Supabase.") from exc


def cancel_appointment(client: Client, appointment_id: UUID) -> AppointmentResponse:
    existing = get_appointment(client, appointment_id)
    if existing.status == "cancelled":
        raise ConflictError("Appointment is already cancelled.")

    try:
        result = (
            client.table("appointments")
            .update({"status": "cancelled"})
            .eq("id", str(appointment_id))
            .eq("status", "booked")
            .execute()
        )
        if not result.data:
            raise ConflictError("Appointment could not be cancelled because its status changed.")
        return AppointmentResponse(**result.data[0])
    except ConflictError:
        raise
    except Exception as exc:
        logger.error("Failed to cancel appointment: %s", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to cancel appointment in Supabase.") from exc


def get_availability(
    client: Client,
    *,
    target_date: date,
    slot_minutes: int = 30,
    business_start_hour: int = 9,
    business_end_hour: int = 18,
) -> AppointmentAvailabilityResponse:
    now_utc = datetime.now(timezone.utc)
    if target_date < now_utc.date():
        raise ValidationDomainError("Cannot inspect availability for a past date.")
    if business_end_hour <= business_start_hour:
        raise ValidationDomainError("business_end_hour must be greater than business_start_hour.")

    try:
        try:
            from business_config import get_business_config
        except ImportError:
            from backend.business_config import get_business_config
        cfg = get_business_config()
        hours = cfg["hours"].get(target_date.strftime("%a").lower())
        if not hours or target_date.isoformat() in cfg.get("holidays", []):
            return AppointmentAvailabilityResponse(target_date=target_date, slot_minutes=cfg["slot_minutes"], booked_intervals=[], available_slots=[])
        business_start_hour = int(hours["open"].split(":")[0])
        close_parts = hours["close"].split(":")
        business_end_hour = int(close_parts[0])
        slot_minutes = cfg["slot_minutes"]
    except Exception as exc:
        raise ValidationDomainError("Business schedule configuration is unavailable.") from exc
    window_start = datetime.combine(target_date, time(business_start_hour, 0), tzinfo=IST)
    window_end = datetime.combine(target_date, time(business_end_hour, 0), tzinfo=IST)

    try:
        result = (
            client.table("appointments")
            .select("start_time,end_time")
            .eq("status", "booked")
            .lt("start_time", window_end.isoformat())
            .gt("end_time", window_start.isoformat())
            .order("start_time", desc=False)
            .execute()
        )
    except Exception as exc:
        logger.error("Availability query failed: %s", type(exc).__name__)
        raise DatabaseUnavailableError("Unable to query availability from Supabase.") from exc

    booked_intervals: List[AvailabilityWindow] = [
        AvailabilityWindow(
            start_time=_parse_dt(row["start_time"]),
            end_time=_parse_dt(row["end_time"]),
        )
        for row in (result.data or [])
    ]

    available_slots: List[AvailabilityWindow] = []
    delta = timedelta(minutes=slot_minutes)
    cursor = window_start

    while cursor + delta <= window_end:
        slot_end = cursor + delta
        if cursor > datetime.now(IST) + timedelta(minutes=30):
            overlaps = any(
                b.start_time < slot_end and b.end_time > cursor for b in booked_intervals
            )
            if not overlaps:
                available_slots.append(AvailabilityWindow(start_time=cursor.astimezone(timezone.utc), end_time=slot_end.astimezone(timezone.utc)))
        cursor = slot_end

    return AppointmentAvailabilityResponse(
        target_date=target_date,
        slot_minutes=slot_minutes,
        booked_intervals=booked_intervals,
        available_slots=available_slots,
    )
