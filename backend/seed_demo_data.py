"""Idempotently add small demonstration records to Supabase: python seed_demo_data.py"""
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from app.database import get_supabase_client
from app.schemas.appointment import AppointmentCreate
from app.schemas.meeting import ActionItem, MeetingCompleteRequest, MeetingCreate, TranscriptEntry
from app.services.appointment_service import create_appointment
from app.services.meeting_service import complete_meeting, create_meeting

IST = ZoneInfo("Asia/Kolkata")
client = get_supabase_client()
day = datetime.now(IST).date() + timedelta(days=1)
while day.weekday() == 6:
    day += timedelta(days=1)

for name, slot, service in [("Aarav Mehta", time(10, 30), "Consultation"), ("Diya Sharma", time(14, 0), "Follow-up")]:
    start = datetime.combine(day, slot, tzinfo=IST)
    exists = client.table("appointments").select("id").eq("customer_name", name).eq("start_time", start.astimezone(ZoneInfo("UTC")).isoformat()).limit(1).execute()
    if not exists.data:
        create_appointment(client, AppointmentCreate(customer_name=name, contact="+919000000000", start_time=start.astimezone(ZoneInfo("UTC")), end_time=(start + timedelta(minutes=30)).astimezone(ZoneInfo("UTC")), notes=service))

meeting_title = "Kavi Demo: Onboarding Walkthrough"
exists = client.table("meetings").select("id").eq("title", meeting_title).limit(1).execute()
if not exists.data:
    transcript = [
        TranscriptEntry(speaker="Speaker 1", timestamp="00:00:05", text="We will prepare the onboarding checklist by tomorrow."),
        TranscriptEntry(speaker="Speaker 2", timestamp="00:00:18", text="Agreed. I will send the draft before 3 PM."),
    ]
    action = [ActionItem(task="Prepare the onboarding checklist", owner="Aarav Mehta", due_date=datetime.combine(day, time(15), tzinfo=IST).isoformat(), priority="high")]
    meeting = create_meeting(client, MeetingCreate(title=meeting_title, transcript=transcript, summary={"overview": "The team reviewed onboarding and agreed to prepare the checklist.", "key_points": ["Draft due tomorrow before 3 PM."]}, decisions=["Use one shared onboarding checklist."], action_items=action))
    complete_meeting(client, meeting.id, MeetingCompleteRequest())

print(f"Demo appointments and a completed meeting seeded for {day.isoformat()}.")
