-- Runtime repair for existing Kavi Supabase projects.
-- Safe to re-run. Adds missing workspace data tables and the booking reference
-- field required by the planner, without deleting existing rows.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS reference_code TEXT;

UPDATE public.appointments
SET reference_code = 'KAVI-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
WHERE reference_code IS NULL OR btrim(reference_code) = '';

ALTER TABLE public.appointments
  ALTER COLUMN reference_code SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS appointments_reference_code_key
  ON public.appointments(reference_code);

CREATE TABLE IF NOT EXISTS public.sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mode TEXT NOT NULL DEFAULT 'assistant',
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  language_detected TEXT,
  status TEXT NOT NULL DEFAULT 'active'
);

ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS mode TEXT NOT NULL DEFAULT 'assistant';
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS ended_at TIMESTAMPTZ;
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS language_detected TEXT;
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';

CREATE TABLE IF NOT EXISTS public.meetings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES public.sessions(id) ON DELETE SET NULL,
  title TEXT NOT NULL DEFAULT 'Untitled Meeting',
  status TEXT NOT NULL DEFAULT 'in_progress',
  transcript JSONB NOT NULL DEFAULT '[]'::jsonb,
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  decisions JSONB NOT NULL DEFAULT '[]'::jsonb,
  action_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.meetings ADD COLUMN IF NOT EXISTS action_items JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.meetings ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS public.metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  turn_id TEXT NOT NULL,
  stt_latency DOUBLE PRECISION NOT NULL DEFAULT 0,
  llm_latency DOUBLE PRECISION NOT NULL DEFAULT 0,
  tts_latency DOUBLE PRECISION NOT NULL DEFAULT 0,
  total_latency DOUBLE PRECISION NOT NULL DEFAULT 0,
  token_count INTEGER NOT NULL DEFAULT 0,
  audio_seconds DOUBLE PRECISION NOT NULL DEFAULT 0,
  estimated_cost NUMERIC(12, 6) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.metrics ADD COLUMN IF NOT EXISTS id UUID DEFAULT gen_random_uuid();
ALTER TABLE public.metrics ADD COLUMN IF NOT EXISTS session_id UUID;
ALTER TABLE public.metrics ADD COLUMN IF NOT EXISTS turn_id TEXT;
ALTER TABLE public.metrics ADD COLUMN IF NOT EXISTS stt_latency DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE public.metrics ADD COLUMN IF NOT EXISTS llm_latency DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE public.metrics ADD COLUMN IF NOT EXISTS tts_latency DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE public.metrics ADD COLUMN IF NOT EXISTS total_latency DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE public.metrics ADD COLUMN IF NOT EXISTS token_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.metrics ADD COLUMN IF NOT EXISTS audio_seconds DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE public.metrics ADD COLUMN IF NOT EXISTS estimated_cost NUMERIC(12, 6) NOT NULL DEFAULT 0;
ALTER TABLE public.metrics ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();

UPDATE public.metrics SET id = gen_random_uuid() WHERE id IS NULL;
UPDATE public.metrics SET turn_id = 'legacy-' || id::text WHERE turn_id IS NULL OR btrim(turn_id) = '';

DO $$
DECLARE metric_row RECORD; new_session UUID;
BEGIN
  FOR metric_row IN
    SELECT m.id, m.session_id, m.created_at
    FROM public.metrics AS m
    LEFT JOIN public.sessions AS s ON s.id = m.session_id
    WHERE m.session_id IS NULL OR s.id IS NULL
  LOOP
    new_session := gen_random_uuid();
    INSERT INTO public.sessions (id, mode, started_at, ended_at, status)
    VALUES (new_session, 'assistant', metric_row.created_at, metric_row.created_at, 'completed');
    UPDATE public.metrics SET session_id = new_session WHERE id = metric_row.id;
  END LOOP;
END $$;

ALTER TABLE public.metrics ALTER COLUMN session_id SET NOT NULL;
ALTER TABLE public.metrics ALTER COLUMN id SET NOT NULL;
ALTER TABLE public.metrics ALTER COLUMN turn_id SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS metrics_id_key ON public.metrics(id);
CREATE UNIQUE INDEX IF NOT EXISTS metrics_unique_session_turn ON public.metrics(session_id, turn_id);
CREATE INDEX IF NOT EXISTS idx_metrics_created_at ON public.metrics(created_at DESC);

CREATE TABLE IF NOT EXISTS public.handoffs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES public.sessions(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  summary TEXT NOT NULL,
  name TEXT,
  phone TEXT,
  preferred_time TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_handoffs_status_created_at ON public.handoffs(status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.daily_plans (
  plan_date DATE PRIMARY KEY,
  plan JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.handoffs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_plans ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.appointments, public.sessions, public.meetings,
  public.metrics, public.handoffs, public.daily_plans FROM anon, authenticated;
