-- Align git schema with live hub: city-level crawl_sources for GrantDeck Kanto Phase-2.
-- Additive only; never drops sibling app columns.

ALTER TABLE public.crawl_sources
  ADD COLUMN IF NOT EXISTS tokyo_area_code TEXT
    REFERENCES public.tokyo_areas(code) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_crawl_sources_tokyo_area
  ON public.crawl_sources (tokyo_area_code)
  WHERE tokyo_area_code IS NOT NULL;
