-- Harden SECURITY DEFINER RPC: callers may only award XP to themselves unless service_role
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
  v_is_service BOOLEAN;
BEGIN
  v_is_service := (auth.role() = 'service_role');

  IF NOT v_is_service AND auth.uid() IS DISTINCT FROM p_user_id THEN
    RAISE EXCEPTION 'forbidden: can only award XP to the authenticated user';
  END IF;

  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;
  IF p_xp IS NULL OR p_xp <= 0 THEN
    RAISE EXCEPTION 'p_xp must be a positive integer';
  END IF;
  IF p_xp > 5000 THEN
    RAISE EXCEPTION 'p_xp exceeds per-call limit';
  END IF;

  UPDATE public.app_users u
  SET
    xp_total = u.xp_total + p_xp,
    level = GREATEST(1, ((u.xp_total + p_xp) / 500) + 1),
    badges = CASE
      WHEN p_badge IS NULL OR btrim(p_badge) = '' THEN u.badges
      WHEN EXISTS (
        SELECT 1
        FROM jsonb_array_elements_text(
          CASE WHEN jsonb_typeof(u.badges) = 'array' THEN u.badges ELSE '[]'::jsonb END
        ) AS b(val)
        WHERE b.val = p_badge
      ) THEN u.badges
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
