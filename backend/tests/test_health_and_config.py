from __future__ import annotations

import logging
from fastapi.testclient import TestClient

from app.config import Settings
from app.core.logging import SecretRedactingFilter
from app.main import create_app


def test_health_reports_disconnected_when_env_missing():
    settings = Settings(app_env="test", supabase_url="", supabase_service_role_key="")
    app = create_app(custom_settings=settings)
    with TestClient(app) as client:
        for path in ("/health", "/api/v1/health"):
            res = client.get(path)
            assert res.status_code == 200
            body = res.json()
            assert body["status"] == "degraded"
            assert body["backend_status"] == "online"
            assert body["database_connected"] is False
            assert body["database_status"] == "disconnected"
            assert "SUPABASE" not in body.get("api_version", "")


def test_health_reports_connected_only_when_db_query_succeeds(monkeypatch):
    settings = Settings(
        app_env="test",
        supabase_url="https://example-project.supabase.co",
        supabase_service_role_key="super-secret-service-role-key-value-123456",
    )
    monkeypatch.setattr(
        "app.api.routes.health.verify_database_connection",
        lambda _cfg: {"connected": True, "configured": True, "reason": "Supabase PostgreSQL query succeeded."},
    )
    app = create_app(custom_settings=settings)
    with TestClient(app) as client:
        res = client.get("/api/v1/health")
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "ok"
        assert body["database_connected"] is True
        assert body["database_status"] == "connected"
        assert "super-secret-service-role-key" not in res.text
        assert "example-project.supabase.co" not in res.text


def test_config_rejects_malformed_url_and_short_key():
    settings = Settings(
        supabase_url="not-a-valid-url",
        supabase_service_role_key="short",
    )
    issues = settings.configuration_issues()
    assert not settings.is_supabase_configured
    assert len(issues) == 2


def test_secret_redacting_log_filter_masks_service_key():
    secret = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.fake.payload"
    log_filter = SecretRedactingFilter(secrets=[secret])
    record = logging.LogRecord(
        name="test",
        level=logging.INFO,
        pathname=__file__,
        lineno=1,
        msg=f"Attempted auth with {secret}",
        args=(),
        exc_info=None,
    )
    assert log_filter.filter(record) is True
    assert secret not in record.getMessage()
    assert "[REDACTED]" in record.getMessage()


def test_request_size_limit_returns_413():
    settings = Settings(
        app_env="test",
        supabase_url="",
        supabase_service_role_key="",
        max_request_size_bytes=1024,
    )
    app = create_app(custom_settings=settings)
    with TestClient(app) as client:
        oversized = {"question": "A" * 1500, "answer": "Test"}
        res = client.post("/api/v1/faqs", json=oversized)
        assert res.status_code == 413
        assert res.json()["error_code"] == "payload_too_large"
