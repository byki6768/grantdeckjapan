-- GrantDeck-owned Japan jobs pipeline.
-- Shared hub tables (crawl_sources, crawl_logs) and sibling-app tables are untouched.

CREATE TABLE IF NOT EXISTS public.job_crawl_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name TEXT NOT NULL,
  source_type TEXT NOT NULL
    CHECK (source_type = ANY (ARRAY['greenhouse'::text, 'lever'::text, 'json_ld'::text])),
  target_identifier TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  assume_japan BOOLEAN NOT NULL DEFAULT false,
  -- Low-burden policy: never crawl the same source more than once a day.
  crawl_interval_hours INTEGER NOT NULL DEFAULT 24
    CHECK (crawl_interval_hours >= 24),
  last_crawled_at TIMESTAMPTZ,
  next_crawl_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  etag TEXT,
  last_modified TEXT,
  fail_count_day INTEGER NOT NULL DEFAULT 0,
  fail_window_start TIMESTAMPTZ,
  paused_reason TEXT,
  crawl_cursor JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (source_type, target_identifier)
);

CREATE INDEX IF NOT EXISTS idx_job_crawl_sources_due
  ON public.job_crawl_sources (next_crawl_at)
  WHERE is_active = true;

CREATE TABLE IF NOT EXISTS public.jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID REFERENCES public.job_crawl_sources(id) ON DELETE SET NULL,
  source_type TEXT NOT NULL
    CHECK (source_type = ANY (ARRAY['greenhouse'::text, 'lever'::text, 'json_ld'::text])),
  external_id TEXT NOT NULL,
  canonical_url TEXT NOT NULL,
  company_name TEXT NOT NULL,
  title TEXT NOT NULL,
  location_raw TEXT,
  prefecture TEXT,
  city TEXT,
  is_remote BOOLEAN NOT NULL DEFAULT false,
  salary_type TEXT
    CHECK (salary_type IS NULL OR salary_type = ANY (ARRAY['annual'::text, 'monthly'::text, 'daily'::text, 'hourly'::text])),
  salary_min BIGINT CHECK (salary_min IS NULL OR salary_min >= 0),
  salary_max BIGINT CHECK (salary_max IS NULL OR salary_max >= 0),
  salary_currency TEXT NOT NULL DEFAULT 'JPY',
  employment_type TEXT
    CHECK (employment_type IS NULL OR employment_type = ANY (ARRAY['full_time'::text, 'contract'::text, 'part_time'::text, 'intern'::text, 'other'::text])),
  -- Short excerpt only; the full posting lives at apply_url.
  description TEXT CHECK (description IS NULL OR char_length(description) <= 400),
  summary_en TEXT,
  summary_ko TEXT,
  apply_url TEXT NOT NULL CHECK (apply_url LIKE 'https://%'),
  valid_through TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  content_hash TEXT,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (source_type, external_id),
  UNIQUE (canonical_url),
  CHECK (salary_min IS NULL OR salary_max IS NULL OR salary_min <= salary_max)
);

CREATE INDEX IF NOT EXISTS idx_jobs_active_prefecture
  ON public.jobs (prefecture, employment_type)
  WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_jobs_source
  ON public.jobs (source_id, is_active);
CREATE INDEX IF NOT EXISTS idx_jobs_valid_through
  ON public.jobs (valid_through)
  WHERE is_active = true AND valid_through IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.job_crawl_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID REFERENCES public.job_crawl_sources(id) ON DELETE SET NULL,
  status TEXT NOT NULL
    CHECK (status = ANY (ARRAY['success'::text, 'failed'::text, 'skipped'::text, 'not_modified'::text])),
  jobs_found INTEGER NOT NULL DEFAULT 0,
  jobs_upserted INTEGER NOT NULL DEFAULT 0,
  jobs_deactivated INTEGER NOT NULL DEFAULT 0,
  request_count INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER,
  error_message TEXT,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_job_crawl_logs_executed
  ON public.job_crawl_logs (executed_at DESC);
CREATE INDEX IF NOT EXISTS idx_job_crawl_logs_source
  ON public.job_crawl_logs (source_id, executed_at DESC);

ALTER TABLE public.job_crawl_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_crawl_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.job_crawl_sources FROM anon, authenticated;
REVOKE ALL ON public.job_crawl_logs FROM anon, authenticated;
REVOKE ALL ON public.jobs FROM anon, authenticated;

GRANT SELECT ON public.jobs TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_crawl_sources TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.jobs TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_crawl_logs TO service_role;

DROP POLICY IF EXISTS "public_read_active_jobs" ON public.jobs;
CREATE POLICY "public_read_active_jobs"
  ON public.jobs FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

COMMENT ON TABLE public.job_crawl_sources IS 'GrantDeck-owned job sources (ATS boards and company JSON-LD pages).';
COMMENT ON TABLE public.jobs IS 'GrantDeck-owned normalized Japan job postings; apply via apply_url only.';
COMMENT ON TABLE public.job_crawl_logs IS 'GrantDeck-owned job crawl run log and daily request budget ledger.';
