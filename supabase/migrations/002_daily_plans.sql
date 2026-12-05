-- Persist the 9 PM generated plan in the existing Supabase workspace.
CREATE TABLE IF NOT EXISTS public.daily_plans (
  plan_date DATE PRIMARY KEY,
  plan JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.daily_plans ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.daily_plans FROM anon, authenticated;
