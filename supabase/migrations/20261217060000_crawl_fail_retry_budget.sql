-- Per-source daily failure budget (≤6 retries / UTC day, ≥1h apart — enforced in bots).

ALTER TABLE public.crawl_sources
  ADD COLUMN IF NOT EXISTS fail_count_day INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.crawl_sources
  ADD COLUMN IF NOT EXISTS fail_window_start TIMESTAMPTZ;

COMMENT ON COLUMN public.crawl_sources.fail_count_day IS
  'Failed crawl attempts in the current UTC day window (GrantDeck polite policy ≤6).';
COMMENT ON COLUMN public.crawl_sources.fail_window_start IS
  'Start of the UTC day window for fail_count_day.';
