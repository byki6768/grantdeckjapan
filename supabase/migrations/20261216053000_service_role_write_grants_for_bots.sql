-- Bots / GitHub Actions use service_role for cache + grant pipeline writes
GRANT SELECT, INSERT, UPDATE, DELETE ON public.unsplash_photo_cache TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.grants TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.grant_revisions TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_grant_passports TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_my_info_vault TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.crawl_sources TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.crawl_logs TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.app_users TO service_role;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
