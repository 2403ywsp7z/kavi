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
