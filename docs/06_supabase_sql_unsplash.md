# [배포 가이드] 공용 Supabase 마스터 SQL & Unsplash 캐시 배포 매뉴얼

> **대상 생태계:** Japan Quest Hub (`Pick-N-Go Tokyo` · `GrantDeck Japan` · `DropWallet Japan`)  
> **목적:** 단일 Supabase 프로젝트에 3개 앱의 공용/전용 테이블, PostGIS 공간 함수, `pg_cron` 자동화, `unsplash_photo_cache` 테이블을 충돌 없이 배포하고 검증합니다.

---

## 1. 사전 준비 (Supabase 프로젝트 확인)

1. [Supabase Dashboard](https://supabase.com/dashboard)에 로그인합니다.
2. 기존에 `Pick-N-Go`용으로 만든 프로젝트를 선택하거나, 새 프로젝트(Region: **Northeast Asia (Tokyo) `ap-northeast-1`** 권장)를 생성합니다.
3. 좌측 메뉴 **Project Settings > API**에서 아래 3가지 값을 메모해 둡니다.
   * **Project URL** (`https://xxxx.supabase.co`)
   * **anon / public key** (프론트엔드 앱용)
   * **service_role key** (Python 수집 봇·GitHub Actions·서버 API 전용 — **절대 클라이언트 노출 금지**)

---

## 2. 필수 확장 기능(Extensions) 활성화

SQL을 실행하기 전, 공간 검색(`PostGIS`)과 자동 삭제 스케줄러(`pg_cron`)를 대시보드에서 먼저 켜두는 것이 가장 안전합니다.

1. 좌측 메뉴 **Database > Extensions**로 이동합니다.
2. 검색창에 `postgis`를 입력하고 **Enable** 토글을 켭니다.
3. 검색창에 `pg_cron`을 입력하고 **Enable** 토글을 켭니다.

---

## 3. 배포 방법 A: 대시보드 SQL Editor 사용 (가장 빠르고 쉬운 방법)

별도의 CLI 설치 없이 웹 브라우저에서 바로 배포하는 방법입니다.

### Step 3-1. 통합 마스터 SQL 실행
1. 좌측 메뉴 **SQL Editor**로 이동하여 **+ New query**를 클릭합니다.
2. 앞서 정리한 **통합 마스터 SQL 스크립트**(`PART A ~ PART E`: `tokyo_areas`, `app_users`, `crawl_sources`, `crawl_logs`, `events`, `grants`, `drops`, RPC 함수, RLS, `pg_cron` 스케줄) 전체를 복사해 붙여넣습니다.
3. 우측 하단의 **Run** 버튼(단축키 `Ctrl/Cmd + Enter`)을 클릭합니다.
4. 하단 결과창에 `Success. No rows returned`가 표시되면 완료입니다.

### Step 3-2. `unsplash_photo_cache` 테이블 배포
1. 다시 **+ New query**를 클릭하고 아래 SQL을 붙여넣은 뒤 **Run**을 클릭합니다.

```sql
-- Shared Unsplash 24h+ Staggered Cache Table (Zero re-hosting; hotlink URLs only)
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

ALTER TABLE public.unsplash_photo_cache ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_unsplash_cache" ON public.unsplash_photo_cache;
CREATE POLICY "public_read_unsplash_cache"
    ON public.unsplash_photo_cache
    FOR SELECT
    USING (true);
```

---

## 4. 배포 방법 B: Supabase CLI 마이그레이션 사용 (버전 관리 권장)

GitHub 저장소에서 DB 스키마 변경 이력을 체계적으로 관리하려면 Supabase CLI를 사용합니다.

```bash
# 1. Supabase CLI 로그인 및 프로젝트 연결
npx supabase login
npx supabase init
npx supabase link --project-ref <YOUR_PROJECT_REF>

# 2. 마이그레이션 파일 생성
mkdir -p supabase/migrations
# supabase/migrations/20261215000001_master_hub_schema.sql      (마스터 SQL 저장)
# supabase/migrations/20261215000002_unsplash_photo_cache.sql   (Unsplash 캐시 SQL 저장)

# 3. 원격 Supabase DB로 푸시
npx supabase db push
```

---

## 5. 멀티 앱 인증(Auth) 및 도메인 설정

3개의 독립된 앱이 1개의 로그인(SSO)을 공유하도록 대시보드에서 허용 URL과 익명 로그인을 설정합니다.

1. **Guest(익명) 로그인 활성화:**
   * 좌측 메뉴 **Authentication > Providers**로 이동합니다.
   * **Anonymous Sign-Ins** 항목을 활성화(**Enable**)합니다.
2. **3개 앱 Redirect URL 다중 등록:**
   * 좌측 메뉴 **Authentication > URL Configuration**으로 이동합니다.
   * **Redirect URLs** 목록에 3개 앱의 Vercel 배포 주소와 로컬 개발 주소를 모두 추가합니다.
     * `http://localhost:3000/**`
     * `https://pickngojapan-xi.vercel.app/**`
     * `https://grantdeck-*.vercel.app/**` (배포 후 확정 도메인 추가)
     * `https://dropwallet-*.vercel.app/**` (배포 후 확정 도메인 추가)
3. **Google OAuth 통합 브랜드명 (선택):**
   * Google Cloud Console의 OAuth 동의 화면 앱 이름을 `Japan Quest Hub` 등 포괄적인 이름으로 설정하면 3개 앱 어디서 로그인해도 자연스럽습니다.

---

## 6. 배포 정상 작동 검증 (Verification SQL)

SQL Editor에서 아래 검증 쿼리를 실행하여 모든 테이블과 스케줄러가 정상 등록되었는지 확인합니다.

```sql
-- 1. 도쿄 49개 지역 마스터 데이터 확인 (결과: 49)
SELECT COUNT(*) AS tokyo_area_count FROM public.tokyo_areas;

-- 2. 주요 공용/전용 테이블 생성 확인
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN (
    'tokyo_areas', 'app_users', 'crawl_sources', 'crawl_logs',
    'unsplash_photo_cache', 'events', 'grants', 'drops'
  )
ORDER BY table_name;

-- 3. 등록된 초기 크롤링 소스 확인
SELECT source_key, target_apps, adapter_type, crawl_frequency
FROM public.crawl_sources;

-- 4. pg_cron 자동 삭제 및 상태 동기화 스케줄 확인
SELECT jobid, jobname, schedule, active
FROM cron.job;
```

* `tokyo_area_count`가 **49**이고, 8개 핵심 테이블과 `cron.job` 목록(`cleanup-guest-data-72hours`, `sync-cross-app-lifecycle`, `cleanup-sliding-window-3days`)이 모두 `active = true`로 나오면 DB 배포가 완벽히 완료된 것입니다.

---

## 7. 각 앱 환경 변수(`.env.local` / Vercel) 연결

3개 앱(Pick-N-Go, GrantDeck, DropWallet) 및 GitHub Actions 수집 봇에 동일한 Supabase 키를 연결합니다.

```env
# 클라이언트(Next.js / Flutter) 및 Vercel 공용
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key

# 서버 API Route 및 GitHub Actions Python 봇 전용 (클라이언트 노출 금지)
SUPABASE_SERVICE_ROLE_KEY=your-service-role-secret-key
```

> **보안 주의:** `unsplash_photo_cache`와 `events`/`grants`/`drops` 테이블에 데이터를 쓰기(INSERT/UPDATE)하는 작업은 반드시 `SUPABASE_SERVICE_ROLE_KEY`를 사용하는 서버 API Route 또는 GitHub Actions 봇에서만 수행해야 합니다.