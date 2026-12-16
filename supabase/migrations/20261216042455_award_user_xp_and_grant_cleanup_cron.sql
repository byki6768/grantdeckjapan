-- Atomic XP award + level bump + optional badge append
CREATE OR REPLACE FUNCTION public.award_user_xp(
  p_user_id UUID,
  p_xp INTEGER,
  p_badge TEXT DEFAULT NULL
)
RETURNS TABLE (
  user_id UUID,
  xp_total INTEGER,
  level INTEGER,
  badges JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_xp INTEGER;
  v_level INTEGER;
  v_badges JSONB;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;
  IF p_xp IS NULL OR p_xp <= 0 THEN
    RAISE EXCEPTION 'p_xp must be a positive integer';
  END IF;

  UPDATE public.app_users u
  SET
    xp_total = u.xp_total + p_xp,
    level = GREATEST(1, ((u.xp_total + p_xp) / 500) + 1),
    badges = CASE
      WHEN p_badge IS NULL OR btrim(p_badge) = '' THEN u.badges
      WHEN u.badges ? p_badge THEN u.badges
      WHEN jsonb_typeof(u.badges) = 'array' THEN u.badges || to_jsonb(p_badge)
      ELSE jsonb_build_array(p_badge)
    END,
    last_active_at = NOW()
  WHERE u.id = p_user_id
  RETURNING u.id, u.xp_total, u.level, u.badges
  INTO user_id, v_xp, v_level, v_badges;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'app_users row not found for %', p_user_id;
  END IF;

  xp_total := v_xp;
  level := v_level;
  badges := v_badges;
  RETURN NEXT;
END;
$fn$;

REVOKE ALL ON FUNCTION public.award_user_xp(UUID, INTEGER, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.award_user_xp(UUID, INTEGER, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.award_user_xp(UUID, INTEGER, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.cleanup_closed_grants_7days()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM public.grants g
  WHERE g.status IN ('closed', 'budget_exhausted')
    AND g.updated_at < NOW() - INTERVAL '7 days';
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$fn$;

REVOKE ALL ON FUNCTION public.cleanup_closed_grants_7days() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cleanup_closed_grants_7days() TO service_role;

DO $do$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'cleanup-closed-grants-7days'
  ) THEN
    PERFORM cron.schedule(
      'cleanup-closed-grants-7days',
      '0 19 * * *',
      'SELECT public.cleanup_closed_grants_7days();'
    );
  END IF;
END;
$do$;
