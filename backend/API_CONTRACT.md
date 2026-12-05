# KAVI AI Voice Agent — Phase 2 API Integration Contract

Base URL (local development): `http://localhost:8000`
API Prefix: `/api/v1`

This document maps the **Phase 1 React + Vite frontend** (`frontend/src/services/kaviAdapter.js` and `frontend/src/pages/*`) to the **Phase 2 FastAPI + Supabase backend**.

---

## Standard Error Response Envelope

All validation, domain, and server errors return consistent JSON without leaking stack traces or credentials:

```json
{
  "detail": "Human-readable message",
  "error_code": "conflict | not_found | validation_error | database_unavailable | configuration_error | payload_too_large | rate_limit_exceeded | internal_server_error",
  "status_code": 409
}
```

Validation errors (`422`) additionally include an `errors` array:

```json
{
  "detail": "Request validation failed.",
  "error_code": "validation_error",
  "status_code": 422,
  "errors": [
    {
      "loc": ["body", "start_time"],
      "msg": "Value error, Appointment start_time must be in the future.",
      "type": "value_error"
    }
  ]
}
```

---

## 1. Health & System Status

Used by `TopNav.jsx` and `kaviAdapter.js` (`checkHealth`) to display `Backend Connected` / `Backend Disconnected`.

- **Endpoints:** `GET /health` and `GET /api/v1/health`
- **Status Codes:** `200 OK` (both when DB is connected and degraded so the frontend can inspect `database_connected`)
- **Response:**
```json
{
  "status": "ok",
  "backend_status": "online",
  "database_connected": true,
  "database_status": "connected",
  "api_version": "0.2.0",
  "environment": "development",
  "message": "Supabase PostgreSQL query succeeded."
}
```
When Supabase credentials are missing or unreachable, `status` is `"degraded"`, `database_connected` is `false`, and `database_status` is `"disconnected"`.

---

## 2. Appointments (`/api/v1/appointments`)

Maps to `AppointmentsPage.jsx` (`listAppointments`, `getAppointment`, `rescheduleAppointment`, `cancelAppointment`) and `OverviewPage.jsx`.

> **Mapping Note:** Phase 1 `AppointmentsPage.jsx` displays `upcoming`, `past`, and `cancelled` UI tabs derived from `status` + `end_time`. The database stores canonical statuses `"booked"` and `"cancelled"`; any `"booked"` appointment whose `end_time` is in the past can be displayed under the `Past` tab by the frontend adapter in Phase 3.

### 2.1 List Appointments
- **Method & Path:** `GET /api/v1/appointments`
- **Query Params:** `status` (`booked` | `cancelled`), `date` (`YYYY-MM-DD`), `search` (string), `limit` (`1..200`), `offset` (`>= 0`)
- **Status Codes:** `200 OK`, `422 Unprocessable Entity`, `503 Service Unavailable`
- **Response:**
```json
{
  "items": [
    {
      "id": "uuid",
      "reference_code": "KAVI-A1B2C3",
      "customer_name": "Aarav Mehta",
      "contact": "aarav@example.com",
      "start_time": "2026-12-10T10:30:00Z",
      "end_time": "2026-12-10T11:00:00Z",
      "status": "booked",
      "notes": "Onboarding walkthrough",
      "created_at": "2026-12-03T18:00:00Z",
      "updated_at": "2026-12-03T18:00:00Z"
    }
  ],
  "total": 1
}
```

### 2.2 Check Availability
- **Method & Path:** `GET /api/v1/appointments/availability`
- **Query Params:** `date` (`YYYY-MM-DD`, required, cannot be past), `slot_minutes` (`15..120`, default `30`), `business_start_hour` (`0..22`, default `9`), `business_end_hour` (`1..23`, default `18`)
- **Status Codes:** `200 OK`, `422 Unprocessable Entity` (past date or invalid window), `503 Service Unavailable`
- **Response:**
```json
{
  "target_date": "2026-12-10",
  "slot_minutes": 30,
  "booked_intervals": [
    { "start_time": "2026-12-10T10:30:00Z", "end_time": "2026-12-10T11:00:00Z" }
  ],
  "available_slots": [
    { "start_time": "2026-12-10T09:00:00Z", "end_time": "2026-12-10T09:30:00Z" }
  ]
}
```

### 2.3 Get Appointment
- **Method & Path:** `GET /api/v1/appointments/{appointment_id}`
- **Status Codes:** `200 OK`, `404 Not Found`, `422 Unprocessable Entity`, `503 Service Unavailable`

### 2.4 Create Appointment
- **Method & Path:** `POST /api/v1/appointments`
- **Request Body:**
```json
{
  "customer_name": "Aarav Mehta",
  "contact": "aarav@example.com",
  "start_time": "2026-12-10T10:30:00Z",
  "end_time": "2026-12-10T11:00:00Z",
  "notes": "Optional notes"
}
```
- **Validation & Constraints:** Valid email or phone required; `start_time` must be in the future; `end_time > start_time`; PostgreSQL GiST `EXCLUDE` prevents overlapping `"booked"` slots.
- **Status Codes:** `201 Created`, `409 Conflict` (overlapping slot), `422 Unprocessable Entity`, `503 Service Unavailable`

### 2.5 Reschedule Appointment
- **Method & Path:** `PATCH /api/v1/appointments/{appointment_id}/reschedule`
- **Request Body:**
```json
{
  "start_time": "2026-12-11T14:00:00Z",
  "end_time": "2026-12-11T14:45:00Z",
  "notes": "Updated time"
}
```
- **Status Codes:** `200 OK`, `404 Not Found`, `409 Conflict` (already cancelled or overlapping slot), `422 Unprocessable Entity`, `503 Service Unavailable`

### 2.6 Cancel Appointment
- **Method & Path:** `PATCH /api/v1/appointments/{appointment_id}/cancel`
- **Request Body:** None
- **Status Codes:** `200 OK`, `404 Not Found`, `409 Conflict` (already cancelled), `422 Unprocessable Entity`, `503 Service Unavailable`

---

## 3. FAQs (`/api/v1/faqs`)

Supports knowledge retrieval for Kavi's voice/assistant responses.

### 3.1 List FAQs
- **Method & Path:** `GET /api/v1/faqs`
- **Query Params:** `tag`, `limit`, `offset`
- **Status Codes:** `200 OK`, `503 Service Unavailable`
- **Response:** `{ "items": [ { "id": "uuid", "question": "...", "answer": "...", "tags": ["..."], "created_at": "..." } ], "total": 1 }`

### 3.2 Create FAQ
- **Method & Path:** `POST /api/v1/faqs`
- **Request Body:** `{ "question": "What languages does Kavi support?", "answer": "English and Hinglish.", "tags": ["languages"] }`
- **Status Codes:** `201 Created`, `409 Conflict` (duplicate question), `422 Unprocessable Entity`, `503 Service Unavailable`

### 3.3 Search FAQs
- **Method & Path:** `GET /api/v1/faqs/search`
- **Query Params:** `q` (required, 1–200 chars), `tag` (optional), `limit` (`1..100`)
- **Status Codes:** `200 OK`, `422 Unprocessable Entity`, `503 Service Unavailable`

---

## 4. Meeting Intelligence (`/api/v1/meetings`)

Maps to `MeetingIntelligencePage.jsx` (`startMeetingSession`, `stopMeetingSession`, `listMeetings`, `getMeetingSummary`).

### 4.1 Create Meeting
- **Method & Path:** `POST /api/v1/meetings`
- **Request Body:**
```json
{
  "title": "Architecture Review",
  "session_id": null,
  "language_detected": "en",
  "transcript": [
    { "speaker": "Speaker 1", "role": "user", "timestamp": "00:00:14", "text": "Let us align on milestones." }
  ],
  "summary": { "overview": "...", "key_points": ["..."] },
  "decisions": ["Use FastAPI + Supabase"],
  "action_items": [
    { "task": "Run schema migration", "owner": "Backend", "due_date": "2026-12-05", "priority": "high", "status": "open" }
  ]
}
```
- **Status Codes:** `201 Created`, `422 Unprocessable Entity`, `503 Service Unavailable`

### 4.2 List Meetings & Get Meeting
- **Methods & Paths:** `GET /api/v1/meetings` (optional `status`: `in_progress` | `completed`), `GET /api/v1/meetings/{meeting_id}`
- **Status Codes:** `200 OK`, `404 Not Found`, `422 Unprocessable Entity`, `503 Service Unavailable`

### 4.3 Update Meeting
- **Method & Path:** `PATCH /api/v1/meetings/{meeting_id}`
- **Request Body:** Any subset of `title`, `transcript`, `summary`, `decisions`, `action_items`.
- **Status Codes:** `200 OK`, `404 Not Found`, `422 Unprocessable Entity`, `503 Service Unavailable`

### 4.4 Complete Meeting
- **Method & Path:** `POST /api/v1/meetings/{meeting_id}/complete`
- **Request Body (optional):** Final `transcript`, `summary`, `decisions`, `action_items`.
- **Status Codes:** `200 OK`, `404 Not Found`, `409 Conflict` (already completed), `422 Unprocessable Entity`, `503 Service Unavailable`

---

## 5. Daily Planner (`/api/v1/planner`)

Maps to `DailyPlannerPage.jsx` (`Today` / `Tomorrow's Schedule`, `Upcoming Appointments`, `Open Meeting Action Items`).

- **Methods & Paths:** `GET /api/v1/planner/today` and `GET /api/v1/planner/tomorrow`
- **Status Codes:** `200 OK`, `503 Service Unavailable`
- **Response:**
```json
{
  "target_date": "2026-12-04",
  "appointments_count": 1,
  "open_action_items_count": 1,
  "items": [
    {
      "entry_type": "appointment",
      "source_id": "uuid",
      "title": "Appointment: Aarav Mehta",
      "scheduled_at": "2026-12-04T10:30:00Z",
      "end_time": "2026-12-04T11:00:00Z",
      "due_date": null,
      "priority": "high",
      "owner": null,
      "reference_code": "KAVI-A1B2C3",
      "status": "booked"
    }
  ]
}
```

---

## 6. Analytics (`/api/v1/analytics`)

Maps directly to `AnalyticsPage.jsx` and `MetricChartCard.jsx` (`{ label, value }` series arrays).

### 6.1 Overview
- **Method & Path:** `GET /api/v1/analytics/overview`
- **Response (empty DB returns zeroes & `null` averages — never fake values):**
```json
{
  "total_turns": 0,
  "total_sessions": 0,
  "avg_stt_latency_ms": null,
  "avg_llm_latency_ms": null,
  "avg_tts_latency_ms": null,
  "avg_total_latency_ms": null,
  "total_tokens": 0,
  "total_audio_seconds": 0.0,
  "total_estimated_cost_usd": 0.0
}
```

### 6.2 Metrics Series
- **Method & Path:** `GET /api/v1/analytics/metrics`
- **Query Params:** `timeframe` (`24h` | `7d` | `30d`, default `7d`), `session_id` (optional UUID), `limit` (`1..1000`)
- **Response:** Contains raw `items` plus `stt_latency_series`, `llm_latency_series`, `tts_latency_series`, `total_latency_series`, `estimated_cost_series`, and `token_consumption_series` arrays of `{ "label": "...", "value": 0.0 }`.

### 6.3 Sessions
- **Method & Path:** `GET /api/v1/analytics/sessions`
- **Query Params:** `limit`, `offset`
- **Response:** `{ "total": 0, "items": [ { "id": "uuid", "mode": "assistant", "started_at": "...", "ended_at": null, "language_detected": "en", "status": "active", "duration_seconds": null } ] }`

---

## 7. Security & Auth Scope

- **RLS Enabled:** All 5 Supabase tables enable Row Level Security with `anon` and `authenticated` privileges revoked.
- **Backend Boundary:** Only FastAPI holds `SUPABASE_SERVICE_ROLE_KEY`.
- **Workspace Access:** This build uses one private workspace protected by `KAVI_WORKSPACE_TOKEN` on REST and voice endpoints. The token is stored only in `backend/.env` and entered through the frontend workspace gate. Supabase service-role credentials remain backend-only; RLS has no browser-role access policies. This is single-workspace access, not customer-account multi-tenancy.
