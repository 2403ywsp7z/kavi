from __future__ import annotations

import copy
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.database import get_db_client
from app.main import create_app


class _FakeResult:
    def __init__(self, data: List[Dict[str, Any]], count: Optional[int] = None):
        self.data = data
        self.count = count


class _FakeQuery:
    """In-memory mock mimicking Supabase PostgREST query builder for unit tests."""

    def __init__(self, db: Dict[str, List[Dict[str, Any]]], table: str):
        self._db = db
        self._table = table
        self._op = "select"
        self._payload: Any = None
        self._filters: List[Any] = []
        self._or_expr: Optional[str] = None
        self._order_col: Optional[str] = None
        self._order_desc: bool = False
        self._limit: Optional[int] = None
        self._range: Optional[tuple[int, int]] = None
        self._count_mode: Optional[str] = None

    def select(self, _cols: str = "*", count: Optional[str] = None):
        self._op = "select"
        self._count_mode = count
        return self

    def insert(self, data: Dict[str, Any]):
        self._op = "insert"
        self._payload = copy.deepcopy(data)
        return self

    def update(self, data: Dict[str, Any]):
        self._op = "update"
        self._payload = copy.deepcopy(data)
        return self

    def eq(self, col: str, val: Any):
        self._filters.append(("eq", col, val))
        return self

    def neq(self, col: str, val: Any):
        self._filters.append(("neq", col, val))
        return self

    def lt(self, col: str, val: Any):
        self._filters.append(("lt", col, val))
        return self

    def gt(self, col: str, val: Any):
        self._filters.append(("gt", col, val))
        return self

    def gte(self, col: str, val: Any):
        self._filters.append(("gte", col, val))
        return self

    def contains(self, col: str, val: List[Any]):
        self._filters.append(("contains", col, val))
        return self

    def or_(self, expr: str):
        self._or_expr = expr
        return self

    def order(self, col: str, desc: bool = False):
        self._order_col = col
        self._order_desc = desc
        return self

    def limit(self, n: int):
        self._limit = n
        return self

    def range(self, start: int, end: int):
        self._range = (start, end)
        return self

    @staticmethod
    def _cmp_val(v: Any) -> Any:
        if isinstance(v, str) and ("T" in v and (v.endswith("Z") or "+" in v)):
            try:
                return datetime.fromisoformat(v.replace("Z", "+00:00"))
            except ValueError:
                return v
        return v

    def _matches(self, row: Dict[str, Any]) -> bool:
        for op, col, val in self._filters:
            rv = row.get(col)
            if op == "eq" and str(rv) != str(val):
                return False
            if op == "neq" and str(rv) == str(val):
                return False
            if op == "lt" and not (self._cmp_val(rv) < self._cmp_val(val)):
                return False
            if op == "gt" and not (self._cmp_val(rv) > self._cmp_val(val)):
                return False
            if op == "gte" and not (self._cmp_val(rv) >= self._cmp_val(val)):
                return False
            if op == "contains":
                if not isinstance(rv, list) or not all(x in rv for x in val):
                    return False

        if self._or_expr:
            # Supports "col1.ilike.%term%,col2.ilike.%term%"
            matched_any = False
            for part in self._or_expr.split(","):
                col, matcher, pattern = part.split(".", 2)
                if matcher == "ilike":
                    needle = pattern.strip("%").replace("\\%", "%").replace("\\_", "_").lower()
                    if needle in str(row.get(col, "")).lower():
                        matched_any = True
                        break
            if not matched_any:
                return False

        return True

    def _check_appointments_constraints(self, candidate: Dict[str, Any], exclude_id: Optional[str] = None) -> None:
        if candidate.get("status") != "booked":
            return
        c_start = self._cmp_val(candidate["start_time"])
        c_end = self._cmp_val(candidate["end_time"])
        for existing in self._db["appointments"]:
            if exclude_id and str(existing["id"]) == str(exclude_id):
                continue
            if existing.get("status") != "booked":
                continue
            e_start = self._cmp_val(existing["start_time"])
            e_end = self._cmp_val(existing["end_time"])
            if e_start < c_end and e_end > c_start:
                raise Exception('23P01: conflicting key value violates exclusion constraint "appointments_no_overlap_active"')

    def execute(self) -> _FakeResult:
        rows = self._db[self._table]
        now_iso = datetime.now(timezone.utc).isoformat()

        if self._op == "insert":
            row = copy.deepcopy(self._payload)
            row.setdefault("id", str(uuid4()))
            row.setdefault("created_at", now_iso)
            if self._table in {"appointments", "meetings"}:
                row.setdefault("updated_at", now_iso)
            if self._table in {"sessions", "meetings"}:
                row.setdefault("started_at", now_iso)
            if self._table == "appointments":
                for ex in rows:
                    if ex["reference_code"] == row["reference_code"]:
                        raise Exception("23505: duplicate key value violates unique constraint reference_code")
                self._check_appointments_constraints(row)
            if self._table == "faqs":
                for ex in rows:
                    if ex["question"] == row["question"]:
                        raise Exception("23505: duplicate key value violates unique constraint faqs_unique_question")
            rows.append(row)
            return _FakeResult([copy.deepcopy(row)], count=1)

        if self._op == "update":
            updated: List[Dict[str, Any]] = []
            for row in rows:
                if self._matches(row):
                    candidate = copy.deepcopy(row)
                    candidate.update(self._payload)
                    candidate["updated_at"] = now_iso
                    if self._table == "appointments":
                        self._check_appointments_constraints(candidate, exclude_id=row["id"])
                    row.update(candidate)
                    updated.append(copy.deepcopy(row))
            return _FakeResult(updated, count=len(updated))

        matched = [copy.deepcopy(r) for r in rows if self._matches(r)]
        if self._order_col:
            matched.sort(key=lambda r: str(r.get(self._order_col, "")), reverse=self._order_desc)
        total = len(matched)
        if self._range is not None:
            start, end = self._range
            matched = matched[start : end + 1]
        if self._limit is not None:
            matched = matched[: self._limit]
        return _FakeResult(matched, count=total if self._count_mode == "exact" else None)


class FakeSupabaseClient:
    def __init__(self):
        self.db: Dict[str, List[Dict[str, Any]]] = {
            "appointments": [],
            "faqs": [],
            "sessions": [],
            "meetings": [],
            "metrics": [],
        }

    def table(self, name: str) -> _FakeQuery:
        return _FakeQuery(self.db, name)


@pytest.fixture()
def fake_supabase() -> FakeSupabaseClient:
    return FakeSupabaseClient()


@pytest.fixture()
def client(fake_supabase: FakeSupabaseClient) -> TestClient:
    test_settings = Settings(
        app_env="test",
        supabase_url="",
        supabase_service_role_key="",
        cors_origins="http://localhost:5173",
    )
    app = create_app(custom_settings=test_settings)
    app.dependency_overrides[get_db_client] = lambda: fake_supabase
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
