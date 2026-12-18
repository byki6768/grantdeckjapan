-- Allow lobby "jobs" (hiring / open roles) as a grants.category_key value.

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
        'other'::text,
        'jobs'::text
      ]
    )
  );

COMMENT ON CONSTRAINT grants_category_key_check ON public.grants IS
  'Lobby categories plus legacy tokyo_local / investment / business; jobs = regional hiring board.';
