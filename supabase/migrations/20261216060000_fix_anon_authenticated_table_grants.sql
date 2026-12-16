-- Public catalog / cache reads for the GrantDeck client (anon + authenticated)
GRANT SELECT ON public.grants TO anon, authenticated;
GRANT SELECT ON public.grant_revisions TO anon, authenticated;
GRANT SELECT ON public.unsplash_photo_cache TO anon, authenticated;
GRANT SELECT ON public.crawl_logs TO anon, authenticated;
GRANT SELECT ON public.crawl_sources TO anon, authenticated;
GRANT SELECT ON public.tokyo_areas TO anon, authenticated;

-- Owner vault / passport table privileges (RLS still enforces auth.uid())
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_grant_passports TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_my_info_vault TO authenticated;

-- Allow System Status to read non-blocked crawl sources as anon
DROP POLICY IF EXISTS "crawl_sources_public_read" ON public.crawl_sources;
CREATE POLICY "crawl_sources_public_read"
  ON public.crawl_sources
  FOR SELECT
  TO anon, authenticated
  USING (permission_status IS DISTINCT FROM 'BLOCKED');
