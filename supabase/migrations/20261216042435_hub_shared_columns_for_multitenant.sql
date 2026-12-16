-- Additive shared-hub columns for GrantDeck / DropWallet (safe for Pick-N-Go)

ALTER TABLE public.app_users
  ADD COLUMN IF NOT EXISTS xp_total INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS level INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS profile_traits JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS origin_app TEXT NOT NULL DEFAULT 'pickngo'
    CHECK (origin_app = ANY (ARRAY['pickngo'::text, 'grantdeck'::text, 'dropwallet'::text]));

CREATE INDEX IF NOT EXISTS idx_app_users_origin_app
  ON public.app_users (origin_app);

CREATE INDEX IF NOT EXISTS idx_app_users_xp_total
  ON public.app_users (xp_total DESC);

ALTER TABLE public.crawl_sources
  ADD COLUMN IF NOT EXISTS target_apps TEXT[] NOT NULL DEFAULT ARRAY['pickngo']::text[];

UPDATE public.crawl_sources
SET target_apps = ARRAY['pickngo']::text[]
WHERE target_apps IS NULL OR cardinality(target_apps) = 0;

CREATE INDEX IF NOT EXISTS idx_crawl_sources_target_apps
  ON public.crawl_sources USING GIN (target_apps);

ALTER TABLE public.crawl_logs
  ADD COLUMN IF NOT EXISTS target_app TEXT NOT NULL DEFAULT 'pickngo'
    CHECK (target_app = ANY (ARRAY['pickngo'::text, 'grantdeck'::text, 'dropwallet'::text]));

CREATE INDEX IF NOT EXISTS idx_crawl_logs_target_app
  ON public.crawl_logs (target_app, started_at DESC);
