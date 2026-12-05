from __future__ import annotations

from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends
from supabase import Client

from app.database import get_db_client
from app.schemas.planner import DailyPlannerResponse
from app.services import planner_service

router = APIRouter(prefix="/api/v1/planner", tags=["Daily Planner"])
IST = ZoneInfo("Asia/Kolkata")


@router.get(
    "/today",
    response_model=DailyPlannerResponse,
    summary="Get today's daily plan",
    description="Retrieve real booked appointments and open meeting action items for today sorted chronologically.",
)
def get_today_plan(client: Client = Depends(get_db_client)) -> DailyPlannerResponse:
    today_local = datetime.now(IST).date()
    return planner_service.get_plan_for_date(client, today_local)


@router.get(
    "/tomorrow",
    response_model=DailyPlannerResponse,
    summary="Get tomorrow's daily plan",
    description="Retrieve real booked appointments and open meeting action items for tomorrow sorted chronologically.",
)
def get_tomorrow_plan(client: Client = Depends(get_db_client)) -> DailyPlannerResponse:
    tomorrow_local = (datetime.now(IST) + timedelta(days=1)).date()
    return planner_service.get_plan_for_date(client, tomorrow_local)
