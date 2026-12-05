from datetime import date, timedelta

import pytest

import voice_tools


def test_booking_date_and_time_validation():
    with pytest.raises(ValueError, match="YYYY-MM-DD"):
        voice_tools._day("tomorrow")
    with pytest.raises(ValueError, match="30-minute boundary"):
        voice_tools.time_type("10:15")


def test_closed_sunday_suggests_next_free_slots(monkeypatch):
    sunday = date(2026, 12, 6)
    monday = sunday + timedelta(days=1)

    def fake_free_slots(day):
        if day == sunday:
            raise ValueError("Kavi is closed on that day.")
        return [{"start_time": f"{day.isoformat()}T09:00:00+05:30", "end_time": f"{day.isoformat()}T09:30:00+05:30"}]

    monkeypatch.setattr(voice_tools, "_free_slots", fake_free_slots)
    result = voice_tools.check_availability(sunday.isoformat())
    assert result["closed"] is True
    assert result["available_slots"] == []
    assert result["nearest_3_free_slots"][0]["start_time"].startswith(monday.isoformat())


def test_slot_conflict_suggests_three_alternatives(monkeypatch):
    day = (date.today() + timedelta(days=8)).isoformat()
    slots = [{"start_time": f"{day}T{hour}:00:00+05:30", "end_time": f"{day}T{hour}:30:00+05:30"} for hour in ("09", "10", "11", "12")]
    monkeypatch.setattr(voice_tools, "_free_slots", lambda _day: slots)
    with pytest.raises(ValueError, match="Nearest free slots"):
        voice_tools.book_appointment("Ava Patel", day, "09:30", "Consultation", "+919876543210")
