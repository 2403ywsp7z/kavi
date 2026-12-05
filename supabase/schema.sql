-- ============================================================================
-- KAVI AI VOICE AGENT — PHASE 2 INITIAL SUPABASE SCHEMA
-- Migration: 001_initial_schema.sql
--
-- Instructions:
--   1. Open your Supabase Dashboard -> SQL Editor -> New Query.
--   2. Paste the full contents of this file and click "Run".
--   3. Verify all 5 tables (appointments, faqs, sessions, meetings, metrics)
--      appear under Table Editor with RLS enabled.
-- ============================================================================

-- Extensions required for UUID generation and non-overlapping time ranges
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Shared updated_at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- ============================================================================
-- TABLE 1: appointments
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL CHECK (char_length(btrim(customer_name)) >= 2 AND char_length(customer_name) <= 120),
  contact TEXT NOT NULL CHECK (char_length(btrim(contact)) >= 3 AND char_length(contact) <= 160),
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'booked' CHECK (status IN ('booked', 'cancelled')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT appointments_valid_time_range CHECK (end_time > start_time),
  CONSTRAINT appointments_no_overlap_active EXCLUDE USING gist (
    tstzrange(start_time, end_time, '[)') WITH &&
  ) WHERE (status = 'booked')
);

CREATE INDEX IF NOT EXISTS idx_appointments_status_start_time
  ON public.appointments (status, start_time);

CREATE INDEX IF NOT EXISTS idx_appointments_start_end
  ON public.appointments (start_time, end_time);

CREATE INDEX IF NOT EXISTS idx_appointments_customer_name
  ON public.appointments (lower(customer_name));

DROP TRIGGER IF EXISTS trg_appointments_updated_at ON public.appointments;
CREATE TRIGGER trg_appointments_updated_at
  BEFORE UPDATE ON public.appointments
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- TABLE 2: faqs
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.faqs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question TEXT NOT NULL CHECK (char_length(btrim(question)) >= 3 AND char_length(question) <= 500),
  answer TEXT NOT NULL CHECK (char_length(btrim(answer)) >= 1 AND char_length(answer) <= 4000),
  tags TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT faqs_unique_question UNIQUE (question)
);

CREATE INDEX IF NOT EXISTS idx_faqs_tags_gin
  ON public.faqs USING gin (tags);

CREATE INDEX IF NOT EXISTS idx_faqs_search_fts
  ON public.faqs USING gin (to_tsvector('english', question || ' ' || answer));

-- ============================================================================
-- TABLE 3: sessions
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mode TEXT NOT NULL CHECK (mode IN ('assistant', 'meeting')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  ended_at TIMESTAMPTZ,
  language_detected TEXT CHECK (language_detected IS NULL OR language_detected IN ('en', 'hi-en', 'hi')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'cancelled')),
  CONSTRAINT sessions_valid_end_time CHECK (ended_at IS NULL OR ended_at >= started_at)
);

CREATE INDEX IF NOT EXISTS idx_sessions_started_at
  ON public.sessions (started_at DESC);

CREATE INDEX IF NOT EXISTS idx_sessions_mode_status
  ON public.sessions (mode, status);

-- ============================================================================
-- TABLE 4: meetings
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.meetings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES public.sessions(id) ON DELETE SET NULL,
  title TEXT NOT NULL DEFAULT 'Untitled Meeting' CHECK (char_length(btrim(title)) >= 1 AND char_length(title) <= 200),
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed')),
  transcript JSONB NOT NULL DEFAULT '[]'::jsonb,
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  decisions JSONB NOT NULL DEFAULT '[]'::jsonb,
  action_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  started_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  ended_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT meetings_valid_end_time CHECK (ended_at IS NULL OR ended_at >= started_at),
  CONSTRAINT meetings_transcript_is_array CHECK (jsonb_typeof(transcript) = 'array'),
  CONSTRAINT meetings_summary_is_object CHECK (jsonb_typeof(summary) = 'object'),
  CONSTRAINT meetings_decisions_is_array CHECK (jsonb_typeof(decisions) = 'array'),
  CONSTRAINT meetings_action_items_is_array CHECK (jsonb_typeof(action_items) = 'array')
);

CREATE INDEX IF NOT EXISTS idx_meetings_session_id
  ON public.meetings (session_id);

CREATE INDEX IF NOT EXISTS idx_meetings_status_created_at
  ON public.meetings (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_meetings_action_items_gin
  ON public.meetings USING gin (action_items);

DROP TRIGGER IF EXISTS trg_meetings_updated_at ON public.meetings;
CREATE TRIGGER trg_meetings_updated_at
  BEFORE UPDATE ON public.meetings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- TABLE 5: metrics
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  turn_id TEXT NOT NULL CHECK (char_length(btrim(turn_id)) >= 1 AND char_length(turn_id) <= 120),
  stt_latency DOUBLE PRECISION NOT NULL CHECK (stt_latency >= 0),
  llm_latency DOUBLE PRECISION NOT NULL CHECK (llm_latency >= 0),
  tts_latency DOUBLE PRECISION NOT NULL CHECK (tts_latency >= 0),
  total_latency DOUBLE PRECISION NOT NULL CHECK (total_latency >= 0),
  token_count INTEGER NOT NULL DEFAULT 0 CHECK (token_count >= 0),
  audio_seconds DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (audio_seconds >= 0),
  estimated_cost NUMERIC(12, 6) NOT NULL DEFAULT 0 CHECK (estimated_cost >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT metrics_unique_session_turn UNIQUE (session_id, turn_id)
);

CREATE INDEX IF NOT EXISTS idx_metrics_session_created_at
  ON public.metrics (session_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_metrics_created_at
  ON public.metrics (created_at DESC);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
--
-- Security Model:
--   RLS is enabled on all tables with NO permissive policies for `anon` or
--   `authenticated` roles. Direct browser/client access is blocked by default.
--   The FastAPI backend accesses Supabase exclusively using the backend-only
--   SUPABASE_SERVICE_ROLE_KEY (which bypasses RLS) and enforces strict Pydantic
--   validation, rate limiting, and business rules on every endpoint. The private
--   single-workspace APIs and voice socket require KAVI_WORKSPACE_TOKEN.
-- ============================================================================
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.metrics ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.appointments FROM anon, authenticated;
REVOKE ALL ON TABLE public.faqs FROM anon, authenticated;
REVOKE ALL ON TABLE public.sessions FROM anon, authenticated;
REVOKE ALL ON TABLE public.meetings FROM anon, authenticated;
REVOKE ALL ON TABLE public.metrics FROM anon, authenticated;
-- Persist the 9 PM generated plan in the existing Supabase workspace.
CREATE TABLE IF NOT EXISTS public.daily_plans (
  plan_date DATE PRIMARY KEY,
  plan JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.daily_plans ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.daily_plans FROM anon, authenticated;
CREATE TABLE IF NOT EXISTS public.handoffs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES public.sessions(id) ON DELETE SET NULL,
  reason TEXT NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 2 AND 500),
  summary TEXT NOT NULL CHECK (char_length(btrim(summary)) BETWEEN 2 AND 3000),
  name TEXT CHECK (name IS NULL OR char_length(name) <= 120),
  phone TEXT CHECK (phone IS NULL OR char_length(phone) <= 32),
  preferred_time TEXT CHECK (preferred_time IS NULL OR char_length(preferred_time) <= 160),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);
CREATE INDEX IF NOT EXISTS idx_handoffs_status_created_at ON public.handoffs(status, created_at DESC);
ALTER TABLE public.handoffs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.handoffs FROM anon, authenticated;
