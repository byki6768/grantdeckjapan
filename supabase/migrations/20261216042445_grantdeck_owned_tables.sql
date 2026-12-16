-- GrantDeck-owned tables (do not touch events/saved_routes/drops)

CREATE TABLE IF NOT EXISTS public.grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID REFERENCES public.crawl_sources(id) ON DELETE SET NULL,
  source_url TEXT NOT NULL,
  source_url_hash TEXT NOT NULL UNIQUE,
  external_id TEXT,
  title_ja TEXT NOT NULL,
  title_en TEXT,
  title_ko TEXT,
  summary_ja TEXT,
  summary_en TEXT,
  summary_ko TEXT,
  agency_name_ja TEXT,
  agency_name_en TEXT,
  agency_name_ko TEXT,
  grant_kind TEXT NOT NULL DEFAULT 'subsidy'
    CHECK (grant_kind = ANY (ARRAY['subsidy'::text, 'grant'::text, 'contest'::text, 'accelerator'::text])),
  category_key TEXT NOT NULL DEFAULT 'startup'
    CHECK (category_key = ANY (ARRAY[
      'startup'::text,
      'it_dx'::text,
      'foreigner'::text,
      'tokyo_local'::text,
      'contest'::text,
      'employment'::text,
      'other'::text
    ])),
  max_amount_jpy BIGINT,
  subsidy_rate_text TEXT,
  foreigner_eligible BOOLEAN NOT NULL DEFAULT false,
  tokyo_area_code TEXT REFERENCES public.tokyo_areas(code) ON DELETE SET NULL,
  nationwide BOOLEAN NOT NULL DEFAULT true,
  application_start_at TIMESTAMPTZ,
  application_deadline_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status = ANY (ARRAY[
      'open'::text,
      'closed'::text,
      'budget_exhausted'::text,
      'upcoming'::text
    ])),
  eligibility_quote_ja TEXT,
  deadline_quote_ja TEXT,
  official_pdf_url TEXT,
  official_portal_url TEXT,
  checklist_template JSONB NOT NULL DEFAULT '[]'::jsonb,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  last_checked_at TIMESTAMPTZ,
  etag TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_grants_status_deadline
  ON public.grants (status, application_deadline_at);
CREATE INDEX IF NOT EXISTS idx_grants_category
  ON public.grants (category_key, status);
CREATE INDEX IF NOT EXISTS idx_grants_foreigner
  ON public.grants (foreigner_eligible) WHERE foreigner_eligible = true;
CREATE INDEX IF NOT EXISTS idx_grants_tokyo_area
  ON public.grants (tokyo_area_code);
CREATE INDEX IF NOT EXISTS idx_grants_kind
  ON public.grants (grant_kind, status);

CREATE TABLE IF NOT EXISTS public.grant_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grant_id UUID NOT NULL REFERENCES public.grants(id) ON DELETE CASCADE,
  change_type TEXT NOT NULL
    CHECK (change_type = ANY (ARRAY[
      'created'::text,
      'deadline_changed'::text,
      'status_changed'::text,
      'budget_exhausted'::text,
      'content_updated'::text,
      'closed'::text
    ])),
  previous_status TEXT,
  new_status TEXT,
  previous_deadline_at TIMESTAMPTZ,
  new_deadline_at TIMESTAMPTZ,
  note TEXT,
  detected_keywords TEXT[],
  raw_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_grant_revisions_grant_id
  ON public.grant_revisions (grant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.user_grant_passports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  grant_id UUID NOT NULL REFERENCES public.grants(id) ON DELETE CASCADE,
  torn_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  stamp_label TEXT NOT NULL DEFAULT 'APPLIED / COMMITTED',
  xp_awarded INTEGER NOT NULL DEFAULT 150,
  checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
  reminder_alarms JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, grant_id)
);

CREATE INDEX IF NOT EXISTS idx_user_grant_passports_user
  ON public.user_grant_passports (user_id, torn_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_grant_passports_grant
  ON public.user_grant_passports (grant_id);

CREATE TABLE IF NOT EXISTS public.user_my_info_vault (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  app_name TEXT NOT NULL DEFAULT 'grantdeck'
    CHECK (app_name = ANY (ARRAY['grantdeck'::text, 'dropwallet'::text, 'pickngo'::text])),
  founder_bio TEXT,
  corporate_info JSONB NOT NULL DEFAULT '{}'::jsonb,
  resume_docs JSONB NOT NULL DEFAULT '[]'::jsonb,
  exploration_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  calendar_schedules JSONB NOT NULL DEFAULT '[]'::jsonb,
  alarm_prefs JSONB NOT NULL DEFAULT '{"d7":true,"d3":true,"d1":true,"h3":true}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, app_name)
);

CREATE INDEX IF NOT EXISTS idx_user_my_info_vault_user_app
  ON public.user_my_info_vault (user_id, app_name);

ALTER TABLE public.grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grant_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_grant_passports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_my_info_vault ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_grants" ON public.grants;
CREATE POLICY "public_read_grants"
  ON public.grants FOR SELECT USING (true);

DROP POLICY IF EXISTS "public_read_grant_revisions" ON public.grant_revisions;
CREATE POLICY "public_read_grant_revisions"
  ON public.grant_revisions FOR SELECT USING (true);

DROP POLICY IF EXISTS "owner_select_user_grant_passports" ON public.user_grant_passports;
CREATE POLICY "owner_select_user_grant_passports"
  ON public.user_grant_passports FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "owner_insert_user_grant_passports" ON public.user_grant_passports;
CREATE POLICY "owner_insert_user_grant_passports"
  ON public.user_grant_passports FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "owner_update_user_grant_passports" ON public.user_grant_passports;
CREATE POLICY "owner_update_user_grant_passports"
  ON public.user_grant_passports FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "owner_delete_user_grant_passports" ON public.user_grant_passports;
CREATE POLICY "owner_delete_user_grant_passports"
  ON public.user_grant_passports FOR DELETE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "owner_select_user_my_info_vault" ON public.user_my_info_vault;
CREATE POLICY "owner_select_user_my_info_vault"
  ON public.user_my_info_vault FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "owner_insert_user_my_info_vault" ON public.user_my_info_vault;
CREATE POLICY "owner_insert_user_my_info_vault"
  ON public.user_my_info_vault FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "owner_update_user_my_info_vault" ON public.user_my_info_vault;
CREATE POLICY "owner_update_user_my_info_vault"
  ON public.user_my_info_vault FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "owner_delete_user_my_info_vault" ON public.user_my_info_vault;
CREATE POLICY "owner_delete_user_my_info_vault"
  ON public.user_my_info_vault FOR DELETE
  USING (auth.uid() = user_id);
