from __future__ import annotations

from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from uuid import uuid4


def test_faq_create_list_and_search(client):
    create_res = client.post(
        "/api/v1/faqs",
        json={
            "question": "Which languages does Kavi support?",
            "answer": "Kavi supports English and Hinglish conversations.",
            "tags": ["Languages", "Voice"],
        },
    )
    assert create_res.status_code == 201
    assert create_res.json()["tags"] == ["languages", "voice"]

    list_res = client.get("/api/v1/faqs")
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 1

    search_hit = client.get("/api/v1/faqs/search?q=Hinglish")
    assert search_hit.status_code == 200
    assert search_hit.json()["total"] == 1

    search_miss = client.get("/api/v1/faqs/search?q=nonexistent_xyz")
    assert search_miss.status_code == 200
    assert search_miss.json()["items"] == []


def test_meeting_lifecycle_and_planner_sorting(client, fake_supabase):
    today_date = datetime.now(ZoneInfo("Asia/Kolkata")).date().isoformat()
    tomorrow = datetime.now(ZoneInfo("Asia/Kolkata")).replace(hour=11, minute=0, second=0, microsecond=0) + timedelta(days=1)
    while tomorrow.weekday() == 6:
        tomorrow += timedelta(days=1)

    # Book tomorrow appointment
    apt_res = client.post(
        "/api/v1/appointments",
        json={
            "customer_name": "Neha Verma",
            "contact": "neha@example.com",
            "start_time": tomorrow.isoformat(),
            "end_time": (tomorrow + timedelta(minutes=30)).isoformat(),
        },
    )
    assert apt_res.status_code == 201

    # Create and update meeting with action items
    mtg_res = client.post(
        "/api/v1/meetings",
        json={
            "title": "Product Sync",
            "language_detected": "en",
            "transcript": [
                {"speaker": "Speaker 1", "role": "user", "timestamp": "00:00:10", "text": "Let us ship Phase 2."}
            ],
            "decisions": ["Finalize API contract"],
            "action_items": [
                {
                    "id": "act-1",
                    "task": "Verify Supabase migration",
                    "owner": "Backend",
                    "due_date": today_date,
                    "priority": "high",
                    "status": "open",
                }
            ],
        },
    )
    assert mtg_res.status_code == 201
    meeting = mtg_res.json()
    assert meeting["status"] == "in_progress"

    get_mtg = client.get(f"/api/v1/meetings/{meeting['id']}")
    assert get_mtg.status_code == 200
    assert get_mtg.json()["title"] == "Product Sync"

    patch_mtg = client.patch(
        f"/api/v1/meetings/{meeting['id']}",
        json={"summary": {"overview": "Aligned on Phase 2 backend delivery."}},
    )
    assert patch_mtg.status_code == 200
    assert patch_mtg.json()["summary"]["overview"] == "Aligned on Phase 2 backend delivery."

    complete_mtg = client.post(f"/api/v1/meetings/{meeting['id']}/complete")
    assert complete_mtg.status_code == 200
    assert complete_mtg.json()["status"] == "completed"
    assert complete_mtg.json()["ended_at"] is not None

    today_plan = client.get("/api/v1/planner/today")
    assert today_plan.status_code == 200
    assert today_plan.json()["open_action_items_count"] == 1

    # The next open business day can be later than calendar tomorrow (Sunday is closed).
    from app.services.planner_service import get_plan_for_date
    tomorrow_plan = get_plan_for_date(fake_supabase, tomorrow.date())
    assert tomorrow_plan.appointments_count == 1
    assert tomorrow_plan.items[0].entry_type == "appointment"


def test_analytics_empty_and_populated_responses(client, fake_supabase):
    # Empty state: no fabricated metrics
    empty_ov = client.get("/api/v1/analytics/overview")
    assert empty_ov.status_code == 200
    assert empty_ov.json()["total_turns"] == 0
    assert empty_ov.json()["avg_total_latency_ms"] is None
    assert empty_ov.json()["total_estimated_cost_usd"] == 0.0

    empty_metrics = client.get("/api/v1/analytics/metrics?timeframe=7d")
    assert empty_metrics.status_code == 200
    assert empty_metrics.json()["items"] == []
    assert empty_metrics.json()["stt_latency_series"] == []

    # Seed a real row in fake_supabase to verify calculation logic
    sess_id = str(uuid4())
    now_iso = datetime.now(timezone.utc).isoformat()
    fake_supabase.db["sessions"].append(
        {
            "id": sess_id,
            "mode": "assistant",
            "started_at": now_iso,
            "ended_at": now_iso,
            "language_detected": "en",
            "status": "completed",
        }
    )
    fake_supabase.db["metrics"].append(
        {
            "id": str(uuid4()),
            "session_id": sess_id,
            "turn_id": "turn-1",
            "stt_latency": 120.0,
            "llm_latency": 340.0,
            "tts_latency": 180.0,
            "total_latency": 640.0,
            "token_count": 450,
            "audio_seconds": 6.5,
            "estimated_cost": 0.0021,
            "created_at": now_iso,
        }
    )

    ov = client.get("/api/v1/analytics/overview").json()
    assert ov["total_turns"] == 1
    assert ov["avg_total_latency_ms"] == 640.0
    assert ov["total_tokens"] == 450

    metrics = client.get("/api/v1/analytics/metrics?timeframe=24h").json()
    assert metrics["total"] == 1
    assert len(metrics["stt_latency_series"]) == 1

    sessions = client.get("/api/v1/analytics/sessions").json()
    assert sessions["total"] == 1
    assert sessions["items"][0]["duration_seconds"] == 0.0
