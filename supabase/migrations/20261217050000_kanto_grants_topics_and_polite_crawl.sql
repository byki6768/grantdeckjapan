-- Kanto expansion: prefecture/topics on grants + polite crawl scheduling + 30-day retention.
-- Shared hub tables (tokyo_areas, crawl_sources, crawl_logs) are only altered additively.

-- ---------------------------------------------------------------------------
-- grants: region + topic taxonomy (nationwide keeps prefecture_code NULL)
-- ---------------------------------------------------------------------------
ALTER TABLE public.grants
  ADD COLUMN IF NOT EXISTS prefecture_code TEXT
    CHECK (
      prefecture_code IS NULL
      OR prefecture_code = ANY (
        ARRAY['TOKYO'::text, 'KANAGAWA'::text, 'CHIBA'::text, 'SAITAMA'::text]
      )
    );

ALTER TABLE public.grants
  ADD COLUMN IF NOT EXISTS topic_keys TEXT[] NOT NULL DEFAULT '{}'::text[];

ALTER TABLE public.grants
  ADD COLUMN IF NOT EXISTS collected_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Widen category_key for investment / business while keeping lobby card ids
ALTER TABLE public.grants DROP CONSTRAINT IF EXISTS grants_category_key_check;
ALTER TABLE public.grants
  ADD CONSTRAINT grants_category_key_check CHECK (
    category_key = ANY (
      ARRAY[
        'startup'::text,
        'it_dx'::text,
        'foreigner'::text,
        'tokyo_local'::text,
        'contest'::text,
        'employment'::text,
        'investment'::text,
        'business'::text,
        'other'::text
      ]
    )
  );

-- Topic keys must stay within the allowed taxonomy when non-empty
ALTER TABLE public.grants DROP CONSTRAINT IF EXISTS grants_topic_keys_check;
ALTER TABLE public.grants
  ADD CONSTRAINT grants_topic_keys_check CHECK (
    topic_keys <@ ARRAY[
      'support'::text,
      'investment'::text,
      'hiring'::text,
      'business'::text,
      'subsidy'::text,
      'contest'::text
    ]::text[]
  );

CREATE INDEX IF NOT EXISTS idx_grants_prefecture_status
  ON public.grants (prefecture_code, status);

CREATE INDEX IF NOT EXISTS idx_grants_topic_keys
  ON public.grants USING GIN (topic_keys);

CREATE INDEX IF NOT EXISTS idx_grants_collected_at
  ON public.grants (collected_at);

-- ---------------------------------------------------------------------------
-- crawl_sources: schedule fields for 24h staggered polite ingest
-- ---------------------------------------------------------------------------
ALTER TABLE public.crawl_sources
  ADD COLUMN IF NOT EXISTS next_crawl_at TIMESTAMPTZ;

ALTER TABLE public.crawl_sources
  ADD COLUMN IF NOT EXISTS last_success_at TIMESTAMPTZ;

ALTER TABLE public.crawl_sources
  ADD COLUMN IF NOT EXISTS host TEXT;

ALTER TABLE public.crawl_sources
  ADD COLUMN IF NOT EXISTS prefecture_code TEXT
    CHECK (
      prefecture_code IS NULL
      OR prefecture_code = ANY (
        ARRAY['TOKYO'::text, 'KANAGAWA'::text, 'CHIBA'::text, 'SAITAMA'::text]
      )
    );

ALTER TABLE public.crawl_sources
  ADD COLUMN IF NOT EXISTS default_topic_keys TEXT[] NOT NULL DEFAULT '{}'::text[];

UPDATE public.crawl_sources
SET host = lower(substring(target_url FROM 'https?://([^/]+)'))
WHERE host IS NULL AND target_url IS NOT NULL;

UPDATE public.crawl_sources
SET next_crawl_at = COALESCE(next_crawl_at, NOW())
WHERE 'grantdeck' = ANY (target_apps)
  AND next_crawl_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_crawl_sources_next_crawl
  ON public.crawl_sources (next_crawl_at)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_crawl_sources_host
  ON public.crawl_sources (host)
  WHERE is_active = true;

-- ---------------------------------------------------------------------------
-- 30-day rolling retention (replaces 7-day closed-only cleanup)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cleanup_stale_grants_30days()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM public.grants g
  WHERE (
      g.status IN ('closed', 'budget_exhausted')
      AND COALESCE(g.updated_at, g.collected_at) < NOW() - INTERVAL '30 days'
    )
    OR (
      g.collected_at < NOW() - INTERVAL '30 days'
      AND g.status IN ('closed', 'budget_exhausted', 'upcoming')
    );
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$fn$;

REVOKE ALL ON FUNCTION public.cleanup_stale_grants_30days() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cleanup_stale_grants_30days() TO service_role;

-- Keep old function as a thin wrapper for any leftover callers
CREATE OR REPLACE FUNCTION public.cleanup_closed_grants_7days()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
BEGIN
  RETURN public.cleanup_stale_grants_30days();
END;
$fn$;

DO $do$
BEGIN
  -- Unschedule old job name if present
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cleanup-closed-grants-7days') THEN
    PERFORM cron.unschedule('cleanup-closed-grants-7days');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cleanup-stale-grants-30days') THEN
    PERFORM cron.schedule(
      'cleanup-stale-grants-30days',
      '0 19 * * *',
      'SELECT public.cleanup_stale_grants_30days();'
    );
  END IF;
END;
$do$;
