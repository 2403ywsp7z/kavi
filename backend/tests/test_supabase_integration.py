from __future__ import annotations

import pytest

from app.config import Settings
from app.database import verify_database_connection


@pytest.mark.integration
def test_real_supabase_connection_when_configured():
    """
    Live integration test against the real Supabase instance configured in backend/.env.
    Skipped automatically when credentials are missing so offline unit runs never report
    a false positive database pass.
    """
    settings = Settings()
    if not settings.is_supabase_configured:
        pytest.skip("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are not set in backend/.env.")

    result = verify_database_connection(settings)
    assert result["connected"] is True, f"Supabase check failed: {result['reason']}"
