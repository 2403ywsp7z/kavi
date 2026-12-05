from __future__ import annotations

import logging
from typing import Any, Dict, Optional

from fastapi import Depends
from supabase import Client, create_client

from app.config import Settings, get_settings
from app.core.exceptions import ConfigurationError, DatabaseUnavailableError

logger = logging.getLogger("kavi.database")

_supabase_client: Optional[Client] = None


def reset_supabase_client() -> None:
    """Reset cached client (used in tests or config reloads)."""
    global _supabase_client
    _supabase_client = None


def get_supabase_client(settings: Settings | None = None) -> Client:
    """Return initialized Supabase service-role client or raise ConfigurationError."""
    global _supabase_client
    cfg = settings or get_settings()

    if not cfg.is_supabase_configured:
        raise ConfigurationError(
            "Supabase is not configured. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to backend/.env."
        )

    if _supabase_client is None:
        try:
            _supabase_client = create_client(cfg.supabase_url, cfg.supabase_service_role_key)
        except Exception as exc:
            logger.error("Failed to initialize Supabase client: %s", type(exc).__name__)
            raise DatabaseUnavailableError("Unable to initialize Supabase client.") from exc

    return _supabase_client


def get_db_client(settings: Settings = Depends(get_settings)) -> Client:
    """FastAPI dependency wrapper for Supabase client injection."""
    return get_supabase_client(settings)


def verify_database_connection(settings: Settings | None = None) -> Dict[str, Any]:
    """
    Execute a real, lightweight read query against Supabase to verify connectivity
    and confirm the schema tables are present. Never reports connected without a
    verified successful query.
    """
    cfg = settings or get_settings()
    issues = cfg.configuration_issues()
    if issues:
        return {
            "connected": False,
            "configured": False,
            "reason": " ".join(issues),
        }

    try:
        client = get_supabase_client(cfg)
        client.table("appointments").select("id").limit(1).execute()
        return {
            "connected": True,
            "configured": True,
            "reason": "Supabase PostgreSQL query succeeded.",
        }
    except Exception as exc:
        err_msg = str(exc)
        logger.warning("Supabase connectivity check failed: %s", type(exc).__name__)
        if "relation" in err_msg.lower() and "does not exist" in err_msg.lower():
            reason = "Connected to Supabase, but 001_initial_schema.sql has not been applied."
        else:
            reason = "Supabase database query failed. Verify credentials, network access, and schema."
        return {
            "connected": False,
            "configured": True,
            "reason": reason,
        }
