-- Shared Unsplash 24h+ staggered cache (hotlink URLs only; no re-hosting)
CREATE TABLE IF NOT EXISTS public.unsplash_photo_cache (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    app_scope VARCHAR(20) NOT NULL CHECK (app_scope IN ('shared', 'grantdeck', 'dropwallet', 'pickngo')),
    query_key VARCHAR(120) NOT NULL,
    orientation VARCHAR(20) NOT NULL DEFAULT 'landscape' CHECK (orientation IN ('landscape', 'portrait', 'squarish')),
    photo_id VARCHAR(64) NOT NULL,
    regular_url TEXT NOT NULL,
    small_url TEXT NOT NULL,
    blur_hash VARCHAR(100),
    avg_color VARCHAR(16),
    alt_text TEXT,
    photographer_name VARCHAR(120) NOT NULL,
    photographer_url TEXT NOT NULL,
    unsplash_url TEXT NOT NULL,
    download_location TEXT,
    fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (query_key, orientation, photo_id)
);

CREATE INDEX IF NOT EXISTS idx_unsplash_cache_lookup
    ON public.unsplash_photo_cache (query_key, orientation, fetched_at DESC);

CREATE INDEX IF NOT EXISTS idx_unsplash_cache_app_scope
    ON public.unsplash_photo_cache (app_scope, fetched_at DESC);

ALTER TABLE public.unsplash_photo_cache ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_unsplash_cache" ON public.unsplash_photo_cache;
CREATE POLICY "public_read_unsplash_cache"
    ON public.unsplash_photo_cache
    FOR SELECT
    USING (true);
