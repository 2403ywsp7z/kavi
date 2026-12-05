"""Validated business hours and contact settings for Kavi."""
from __future__ import annotations

import json
import os
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent
load_dotenv(BACKEND_DIR / ".env")


@lru_cache(maxsize=1)
def get_business_config() -> dict:
    path = BACKEND_DIR / "config.json"
    config = json.loads(path.read_text(encoding="utf-8"))
    if config.get("slot_minutes") != 30:
        raise ValueError("Kavi currently requires 30-minute booking slots.")
    if config.get("timezone") != "Asia/Kolkata":
        raise ValueError("Business timezone must be Asia/Kolkata.")
    for service in config.get("services", []):
        if not service.get("name") or not isinstance(service.get("duration_min"), int) or service["duration_min"] < 1:
            raise ValueError("Each service needs a name and positive duration_min.")
    config["support_phone"] = os.getenv("SUPPORT_PHONE", "")
    config["support_email"] = os.getenv("SUPPORT_EMAIL", "")
    return config
