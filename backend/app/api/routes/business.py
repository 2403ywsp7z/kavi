from fastapi import APIRouter

try:
    from business_config import get_business_config
except ImportError:
    from backend.business_config import get_business_config

router = APIRouter(prefix="/api/v1/business", tags=["Business"])


@router.get("/config")
def business_config():
    cfg = get_business_config()
    return {key: cfg[key] for key in ("business_name", "timezone", "hours", "slot_minutes", "last_bookable_slot", "holidays", "services", "support_hours", "handoff", "languages", "support_phone", "support_email")}
