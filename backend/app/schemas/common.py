from __future__ import annotations

from typing import Literal
from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    backend_status: Literal["online"] = "online"
    database_connected: bool
    database_status: Literal["connected", "disconnected"]
    api_version: str
    environment: str
    message: str
