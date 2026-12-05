from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import List
from urllib.parse import urlparse

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Environment-driven configuration for the KAVI Phase 2 backend."""

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "KAVI AI Voice Agent API"
    app_env: str = Field(default="development")
    app_version: str = Field(default="0.2.0")
    api_v1_prefix: str = Field(default="/api/v1")
    log_level: str = Field(default="INFO")

    supabase_url: str = Field(default="")
    supabase_service_role_key: str = Field(default="")
    kavi_workspace_token: str = Field(default="")

    cors_origins: str = Field(
        default="http://localhost:5173,http://127.0.0.1:5173"
    )
    max_request_size_bytes: int = Field(default=1_048_576, ge=1024, le=10_485_760)
    rate_limit_per_minute: int = Field(default=120, ge=10, le=5000)

    @field_validator("supabase_url", "supabase_service_role_key", mode="before")
    @classmethod
    def _strip_whitespace(cls, value: object) -> str:
        if value is None:
            return ""
        return str(value).strip()

    @property
    def cors_origin_list(self) -> List[str]:
        origins = [o.strip() for o in self.cors_origins.split(",") if o.strip()]
        # Never allow wildcard CORS when credentials or restricted access apply.
        return [o for o in origins if o != "*"] or ["http://localhost:5173"]

    @property
    def is_supabase_configured(self) -> bool:
        return len(self.configuration_issues()) == 0

    def configuration_issues(self) -> List[str]:
        issues: List[str] = []
        if not self.supabase_url:
            issues.append("SUPABASE_URL is missing.")
        else:
            parsed = urlparse(self.supabase_url)
            if parsed.scheme not in {"https", "http"} or not parsed.netloc:
                issues.append("SUPABASE_URL must be a valid http(s) URL.")
        if not self.supabase_service_role_key:
            issues.append("SUPABASE_SERVICE_ROLE_KEY is missing.")
        elif len(self.supabase_service_role_key) < 20:
            issues.append("SUPABASE_SERVICE_ROLE_KEY appears malformed.")
        return issues


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
