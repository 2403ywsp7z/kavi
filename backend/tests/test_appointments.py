from __future__ import annotations

from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from uuid import uuid4


def _future_slot(days_ahead: int = 2, start_hour: int = 10, duration_mins: int = 30):
    base = datetime.now(ZoneInfo("Asia/Kolkata")).replace(hour=start_hour, minute=0, second=0, microsecond=0)
    start = base + timedelta(days=days_ahead)
    while start.weekday() == 6:
        start += timedelta(days=1)
    end = start + timedelta(minutes=duration_mins)
    return start.isoformat(), end.isoformat()


def test_create_and_get_appointment(client):
    start_iso, end_iso = _future_slot(days_ahead=2, start_hour=10)
    res = client.post(
        "/api/v1/appointments",
        json={
            "customer_name": "Aarav Mehta",
            "contact": "aarav@example.com",
            "start_time": start_iso,
            "end_time": end_iso,
            "notes": "Voice calibration",
        },
    )
    assert res.status_code == 201
    created = res.json()
    assert created["reference_code"].startswith("KAVI-")
    assert created["status"] == "booked"

    get_res = client.get(f"/api/v1/appointments/{created['id']}")
    assert get_res.status_code == 200
    assert get_res.json()["customer_name"] == "Aarav Mehta"


def test_rejects_past_date_and_invalid_contact(client):
    past_start = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()
    past_end = (datetime.now(timezone.utc) - timedelta(days=1) + timedelta(minutes=30)).isoformat()

    res_past = client.post(
        "/api/v1/appointments",
        json={
            "customer_name": "Priya Nair",
            "contact": "+91 98111 00219",
            "start_time": past_start,
            "end_time": past_end,
        },
    )
    assert res_past.status_code == 422

    start_iso, end_iso = _future_slot(days_ahead=2, start_hour=11)
    res_bad_contact = client.post(
        "/api/v1/appointments",
        json={
            "customer_name": "Priya Nair",
            "contact": "not-an-email-or-phone",
            "start_time": start_iso,
            "end_time": end_iso,
        },
    )
    assert res_bad_contact.status_code == 422


def test_prevents_overlapping_double_booking(client):
    start_iso, end_iso = _future_slot(days_ahead=3, start_hour=14, duration_mins=60)
    first = client.post(
        "/api/v1/appointments",
        json={
            "customer_name": "Rohan Kulkarni",
            "contact": "rohan@example.com",
            "start_time": start_iso,
            "end_time": end_iso,
        },
    )
    assert first.status_code == 201

    overlap_start = (
        datetime.fromisoformat(start_iso) + timedelta(minutes=30)
    ).isoformat()
    overlap_end = (
        datetime.fromisoformat(end_iso) + timedelta(minutes=30)
    ).isoformat()

    second = client.post(
        "/api/v1/appointments",
        json={
            "customer_name": "Sneha Kapoor",
            "contact": "+91 97654 00881",
            "start_time": overlap_start,
            "end_time": overlap_end,
        },
    )
    assert second.status_code == 409
    assert second.json()["error_code"] == "conflict"


def test_reschedule_and_cancel_appointment(client):
    start_iso, end_iso = _future_slot(days_ahead=4, start_hour=9)
    created = client.post(
        "/api/v1/appointments",
        json={
            "customer_name": "Kavya Sharma",
            "contact": "kavya@example.com",
            "start_time": start_iso,
            "end_time": end_iso,
        },
    ).json()

    new_start, new_end = _future_slot(days_ahead=4, start_hour=15)
    resched = client.patch(
        f"/api/v1/appointments/{created['id']}/reschedule",
        json={"start_time": new_start, "end_time": new_end},
    )
    assert resched.status_code == 200
    assert datetime.fromisoformat(resched.json()["start_time"].replace("Z", "+00:00")) == datetime.fromisoformat(new_start).astimezone(timezone.utc)

    cancelled = client.patch(f"/api/v1/appointments/{created['id']}/cancel")
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"

    # Cannot cancel twice or reschedule cancelled appointment
    assert client.patch(f"/api/v1/appointments/{created['id']}/cancel").status_code == 409
    assert (
        client.patch(
            f"/api/v1/appointments/{created['id']}/reschedule",
            json={"start_time": start_iso, "end_time": end_iso},
        ).status_code
        == 409
    )


def test_availability_excludes_booked_slot_and_rejects_past_date(client):
    start_iso, end_iso = _future_slot(days_ahead=5, start_hour=10, duration_mins=30)
    target_day = datetime.fromisoformat(start_iso).date()
    client.post(
        "/api/v1/appointments",
        json={
            "customer_name": "Vikram Rao",
            "contact": "vikram@example.com",
            "start_time": start_iso,
            "end_time": end_iso,
        },
    )

    avail = client.get(f"/api/v1/appointments/availability?date={target_day.isoformat()}")
    assert avail.status_code == 200
    body = avail.json()
    assert len(body["booked_intervals"]) == 1
    booked_instant = datetime.fromisoformat(start_iso).astimezone(timezone.utc)
    assert all(
        datetime.fromisoformat(s["start_time"].replace("Z", "+00:00")) != booked_instant
        for s in body["available_slots"]
    )

    past_day = (datetime.now(ZoneInfo("Asia/Kolkata")) - timedelta(days=2)).date().isoformat()
    past_res = client.get(f"/api/v1/appointments/availability?date={past_day}")
    assert past_res.status_code == 422


def test_missing_appointment_returns_404(client):
    res = client.get(f"/api/v1/appointments/{uuid4()}")
    assert res.status_code == 404
    assert res.json()["error_code"] == "not_found"
