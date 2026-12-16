# GrantDeck Japan — Cursor 개발 진행 마스터 프롬프트

> **사용 방법:** Cursor Agent 모드에서 아래 프롬프트를 **`Step 1 → Step 2A → Step 2B → Step 2C → Step 3`** 순서대로 입력합니다. 각 단계의 `CHECKPOINT`를 통과한 뒤 다음 단계로 진행하세요.
>
> **핵심 아키텍처 요약:**
> - **비주얼 바이브:** Sunlit Editorial & Tactile Stationery (따뜻한 크림 페이퍼 `#FAF7F2`, 딥 네이비 `#1E293B`, 에메랄드 인증 도장 `#0D9488`, 차분하고 묵직한 스프링 물리)
> - **언어 순환:** `日本語 (ja, Default) → English (en) → 한국어 (ko) → 日本語 (ja)` (0ms 즉시 전환)
> - **공용 DB 허브:** `Pick-N-Go Tokyo` 및 `DropWallet Japan`과 단일 Supabase 프로젝트(`Japan Quest Hub`) 공유
> - **이미지 전략:** Pexels 미사용, **Unsplash 무료 API(시간당 50회 한도)**를 24시간 이상 분산 수집(`0 */2 * * *`)하여 공용 `unsplash_photo_cache`에서 핫링크 서빙

---

## [사전 준비] 공용 Supabase Unsplash 캐시 테이블 SQL (1회 실행)

> 이미 공용 Supabase에 `unsplash_photo_cache` 테이블이 생성되어 있다면 이 단계는 건너뛰세요.

```sql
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
CREATE POLICY "public_read_unsplash_cache" ON public.unsplash_photo_cache FOR SELECT USING (true);
```

---

## [Step 1] 프로젝트 세팅, 공용 Supabase 규칙, Unsplash 분산 캐시, 전역 표준

```text
You are a Senior Full-Stack & Motion UX Engineer.
We are building "GrantDeck Japan", a commercial-grade bright PWA built with Next.js (latest, App Router, TypeScript), Tailwind CSS, Framer Motion, Zustand, Lucide React, Supabase (shared DB), and Vercel.
This app discovers Japanese government subsidies (補助金), grants (助成金), startup contests, and Tokyo 49-area municipal support programs, translating and summarizing them with anti-hallucination Japanese evidence quotes for Korean/Global/Japanese users.

0. PROJECT MEMORY & SHARED SUPABASE GUARDRAILS (do this first)
- Create `AGENTS.md` and `.cursor/rules/grantdeck-standards.mdc` (alwaysApply: true) permanently encoding:
  1) SHARED SUPABASE HUB ("Japan Quest Hub"): This app shares ONE Supabase PostgreSQL project with sibling apps ("Pick-N-Go Tokyo" and "DropWallet Japan").
     - Shared tables (READ/USE carefully, NEVER drop or break schema): `public.tokyo_areas`, `public.app_users` (SSO, unified `xp_total`, `level`, `badges`, `profile_traits`, 72h guest auto-delete), `public.crawl_sources` (filtered by `'grantdeck' = ANY(target_apps)`), `public.crawl_logs` (filtered by `target_app = 'grantdeck'`), `public.unsplash_photo_cache`, and RPC `public.award_user_xp`.
     - GrantDeck-owned tables ONLY: `public.grants`, `public.grant_revisions`, `public.user_grant_passports`, plus a new member-only `public.user_my_info_vault` (for resumes, explored history, calendar schedules/alarms, scoped by `app_name = 'grantdeck'`).
     - NEVER touch, drop, or migrate `events`, `saved_routes`, `drops`, `drop_user_reports`, or `user_drop_passports`.
  2) 100% ENGLISH CODEBASE: All filenames, folders, code, types, SQL identifiers, comments, and commits in English. Keep any non-English docs/drafts in `docs/` or `src/legacy_non_english/`.
  3) INSTANT 3-LANGUAGE i18n CYCLE: `src/i18n/ja.json` (DEFAULT), `en.json`, `ko.json` with identical key parity (`npm run check:i18n`). Toggling language MUST cycle strictly in the order: `ja -> en -> ko -> ja` with 0ms reload via Zustand.
  4) 3 SEPARATED LAYOUTS: `src/layouts/mobile_portrait/` (default), `mobile_landscape/` (40% preview / 60% wallet list), `desktop/` (fixed left sidebar + 3-column grid). Presentation ONLY in layout folders; all logic/state in `src/hooks/` and `src/lib/`. SSR renders `mobile_portrait` safely without hydration mismatch.
  5) UNSPLASH FREE-TIER STAGGERED STRATEGY (50 req/hr limit): NEVER use Pexels. Use Unsplash API strictly via a 24h+ staggered pre-fetching cache (`public.unsplash_photo_cache`) + hotlink URLs (`images.unsplash.com`). Always display mandatory photographer attribution ("Photo by [Name] on Unsplash" with UTM params).
  6) MANDATORY HUD & ACCESS RULES:
     - S00 Intro (6s video): top-left small Sound On/Off icon (default OFF), bottom-right `Skip` button ALWAYS in English `"Skip"` across all 3 languages.
     - Top-right small Logout icon on EVERY screen EXCEPT S00 Intro, Sign-Up, and Login.
     - "My Info" screen: strictly for logged-in members (blocked for Guest), requires PASSWORD RE-CONFIRMATION gate before entering. Houses personal profile/resumes vault, explored grants/institutions history, and schedule calendar with deadline alarms.
     - "My Page" screen: view/edit registration info, view login ID & change password, view/edit nickname.
  7) WORKFLOW: Mock-first self-test -> localhost verification -> ALWAYS ask me which GitHub ID/email to use before making any git commit.

1. DISTINCT VIBE & MOTION SIGNATURE (Sunlit Editorial x Japanese Tactile Stationery)
- Do NOT make this look like a street-pop shopping app. The vibe is calm, trustworthy, crisp editorial paper craft:
  - Canvas `#FAF7F2`, Sunlit Ivory Glow `#FFF6E8`, Mint Trust Mist `#ECFDF5`, Pure Surface `#FFFFFF` (`shadow: 0 10px 28px rgba(30,41,59,0.06)`), Primary Ink `#1E293B`, Muted Ink `#64748B`, Trust Emerald `#0D9488`, Stamp Gold `#D97706`.
  - Motion physics: poised, tactile paper/stamp spring (`stiffness: 300-340, damping: 26-30`), micro feedback `0.15-0.2s`, non-blocking rewards `0.5-2.0s`. Respect `prefers-reduced-motion` via `useMotionPreference`. Touch targets >= 44px.
- Fonts: Plus Jakarta Sans + Noto Sans JP via `next/font/google`, Pretendard fallback for Korean.

2. INSTALL & CONFIGURE
`framer-motion`, `zustand`, `lucide-react`, `zod`, `canvas-confetti`, `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`, `@supabase/supabase-js`, `@google/genai`, `@serwist/next`, `serwist`; dev: `@playwright/test`.
Configure `next.config` with `images.remotePatterns` allowing `images.unsplash.com` ONLY (no Pexels). Create `public/manifest.json`, `.env.example` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `UNSPLASH_ACCESS_KEY`).

3. CREATE CORE SCAFFOLD
- `src/store/useAppStore.ts` (lang default `'ja'` with `cycleLang: ja->en->ko->ja`, layoutMode, single-page screen state machine: `intro -> lobby -> login | signup | guestGate -> eligibilityFlip -> readinessDial -> aiLoading -> swipeDeck -> grantReport -> myInfoGate -> myInfo | myPage | grantPassport | badges | systemStatus | animationLab`, user session, xp, level, badges, savedGrants, reorderCount).
- `src/i18n/ja.json`, `en.json`, `ko.json` + `scripts/check-i18n.mjs`.
- `src/lib/motion/presets.ts`, `docs/screen_flow.md`, `docs/motion_coverage_matrix.md`.

CHECKPOINT: `npm run build` and `npm run check:i18n` pass. Ask me which GitHub ID/email to use before committing.
```

---

## [Step 2A] 6초 인트로, 에디토리얼 카드 지갑 로비, 히든 공고 가챠, 플로팅 메뉴

```text
Implement S00 Intro, Global Persistent HUD, and S01 GrantDeck Lobby across all 3 separated layouts (`mobile_portrait`, `mobile_landscape`, `desktop`).

1. S00 INTRO SCREEN (6-second autoplay showcase)
- Plays a 6-second warm sunlit editorial motion intro (supports `<video>` asset with smooth Framer Motion animated fallback if video file is absent).
- Top-left: small Sound On/Off toggle icon (strictly default OFF / muted).
- Bottom-right: `Skip` button ALWAYS rendered in English `"Skip"` regardless of JA/EN/KO language setting. Auto-transitions to S01 Lobby at 6.0s.
- NO Logout icon on S00.

2. GLOBAL PERSISTENT HUD & EDGE-SNAPPING FLOATING MENU
- Top bar (shown on all screens EXCEPT S00 Intro, Login, Sign-Up):
  - Language cycle pill (`日 -> EN -> 한 -> 日`), XP progress bar + Level (Count Up), Saved Pocket counter (Badge Bounce), and strictly at TOP-RIGHT: small Logout icon button (opens clean logout confirmation modal -> clears session -> returns to Login/Lobby).
- Draggable Edge-Snapping Floating Menu (6px tap vs drag threshold, spring snap to nearest left/right edge):
  - Expands staggered items: Language Toggle, Layout Switch (auto/portrait/landscape/desktop), Grant Passport, Badges, My Info (lock icon; hidden or locked with member-only prompt for Guests), My Page, System Status, Animation Lab, Reset Card Order.

3. S01 LOBBY — 7 EDITORIAL PORTFOLIO WALLET CARDS
- 7 tactile stationery/card-wallet items with subtle EMV-inspired brass emblem, official seal badge, animated icon, and pointer-following warm paper sheen:
  - 01 `#1E3A8A -> #0F172A`: AI Hidden Grant Roulette (Gacha Spin)
  - 02 `#0D9488 -> #0F766E`: Startup & Founding Subsidies (創業補助金)
  - 03 `#2563EB -> #1D4ED8`: IT / DX / AI Adoption Grants (IT導入補助金)
  - 04 `#D97706 -> #B45309`: Foreigner & Overseas Corp Eligible (JETRO / Shibuya)
  - 05 `#4F46E5 -> #3730A3`: Tokyo 49 Wards & Cities Local Grants
  - 06 `#E11D48 -> #BE123C`: Contests & Accelerators (公募・ピッチ)
  - 07 `#059669 -> #047857`: Employment & Training Grants (助成金)
- Reorder support via one shared hook: `Reorder.Group` (mobile portrait overlapped stack `-52px` + landscape list) and `@dnd-kit/sortable` (desktop 3-column grid), plus `[Reset Order]` spring animation.
- FEATURE 1 (Hidden Grant Gacha): Clicking Card 01 opens a calm luxury brass-wheel/card momentum roulette (`delay = 45 + progress^3 * 260`), spring-bounce reveal (`stiffness: 380, damping: 24`) picking one of categories 02–07, unlocking the "Grant Seeker" badge, then routing into the eligibility/quest flow.

CHECKPOINT: All 3 layouts render cleanly; S00 sound default OFF + English `Skip` verified; Logout icon absent on Intro/Login/SignUp and present top-right elsewhere; `ja -> en -> ko -> ja` instant toggle verified; `npm run build`, `check:i18n`, and Playwright smoke tests (390x780, 760x450, 1160x760) pass.
```

---

## [Step 2B] 인증(로그인/회원가입/게스트), 3D 자격 플립, 준비도 다이얼, 공고 스와이프

```text
Implement S02–S05 with distinct editorial progression and shared hooks across all 3 layouts.

1. AUTH FLOW (Login / Sign-Up / Guest Gate)
- Support Email, Phone (ID-only option), Google OAuth (Supabase Auth), and Guest (mandatory nickname, 72h auto-expiry notice).
- NO Logout icon on Login and Sign-Up screens.
- Empty/invalid fields trigger horizontal `Shake` + inline localized error.

2. S02 3D BUSINESS ELIGIBILITY FLIP CARDS
- After auth/guest entry, user configures 4 crisp 3D CSS Flip Cards (`preserve-3d`, `rotateY(180deg)`):
  1) Corporation (`法人`) <-> Sole Proprietor / Pre-startup (`個人事業主・創業前`)
  2) Japan Resident (`日本在住`) <-> Korea / Overseas Entity (`海外法人・進出準備`)
  3) Under 3 Years (`創業3年未満`) <-> 3+ Years (`3年以上`)
  4) Solo / Micro (`1人・小規模`) <-> Team / SME (`チーム・中小企業`)
- Saves to `app_users.profile_traits` (localStorage fallback when keys unset) with Toast confirmation.

3. S03 LIQUID READINESS DIAL & DEADLINE FILTER (Feature 2)
- Circular SVG Liquid Wave Dial (`10%–100%`) representing "Document & Business Plan Readiness":
  - Low readiness (10–40%): favors simple grants (`助成金`) & open contests; High readiness (70–100%): unlocks major competitive subsidies (`補助金`).
  - Morphing editorial mood icon (`motion.path`) + subtle warm pastel ambient tint shift.
- 5 Deadline Filter Chips (Scale Down + Ripple + Color Change): `AI Recommended` (Breathing Halo), `D-7 Urgent`, `This Month`, `Within 3 Months`, `Always Open`.
- Optional Tokyo 49-area selector (reads `tokyo_areas` localized in `ja/en/ko` or nationwide toggle).

4. S04 AI ANALYSIS SHIMMER & S05 ONE-HAND SWIPE MATCH DECK (Feature 4)
- S04: Warm paper Skeleton cards with Warm Shimmer sweep + rotating compass/seal icon + retry state on timeout.
- S05: Tinder-physics swipe cards (`useMotionValue(x)` + `useTransform` rotate `-12..+12 deg`, `PASS` / `SAVE` stamp opacity interpolation) + accessible Pass/Save buttons.
- Each card prominently displays:
  - `補助金 (Subsidy)` vs `助成金 (Grant)` pill, `Foreigner Eligible` badge, Max Amount in `JPY` (+ approximate `KRW`), JST precise deadline countdown (`D-Day · HH:MM JST`), and `budget_exhausted` warning if applicable.
  - Right swipe animates into the Saved Pocket with Badge Bounce. `[Inspect Briefing]` triggers a Hero/Shared Element (`layoutId`) transition into S06.

CHECKPOINT: Full flow S00->S05 works with realistic Japanese mock grants (J-Grants, JETRO, Shibuya Startup); Shake, 3D Flip, Liquid Wave, Shimmer, Swipe verified across 3 viewports; build + i18n + Playwright pass.
```

---

## [Step 2C] 브리핑 리포트 & 티켓 찢기, 마이 정보(비번 재확인), 마이 페이지, 관제, Animation Lab

```text
Implement S06 Grant Briefing, Tear-to-Start Ticket, Member-Only "My Info" (Password-Gated), "My Page", "System Status", Gamification, and Animation Lab.

1. S06 PARALLAX GRANT BRIEFING REPORT & TEAR-TO-START (Feature 3)
- Top full-bleed Parallax header photo served from Unsplash cache (`avgColor`/`blurHash` blur-up -> smooth fade-in) with mandatory `"Photo by [Name] on Unsplash"` credit link.
- Anti-Hallucination Evidence Box: displays Korean/English summary directly paired with the collapsible/highlighted ORIGINAL JAPANESE quotes (`eligibility_quote_ja`, `deadline_quote_ja`) and official PDF/portal button.
- 3-Step Reverse-Engineered Application Guide & interactive preparation checklist with check animations.
- TEAR-TO-START COMMITMENT TICKET: Perforated dotted slider with scissors handle; dragging >= 92% tears the ticket -> Rubber Stamp Slam (`"APPLIED / COMMITTED"`, scale `2.4->1`, rotate `-22->-6 deg`, spring damping 16) -> `canvas-confetti` -> `+150 XP` Floating Count Up -> auto-registers deadline schedule + 3-step checklist into Grant Passport & My Info Calendar! Unlocks "Grant Pioneer" badge.

2. MEMBER-ONLY "MY INFO" SCREEN (STRICT PASSWORD RE-CONFIRMATION GATE)
- Accessible ONLY to registered logged-in members (if Guest clicks it, show friendly lock modal inviting Sign-Up).
- Entering "My Info" ALWAYS shows a Password Re-Verification Modal (`Verify Password to Unlock Vault`; horizontal Shake on mismatch; supports mock verification in dev mode).
- Inside My Info (3 crisp tabs):
  1) **Personal & Resume Vault:** store/edit founder bio, corporate info, and upload/manage resume/pitch-deck metadata.
  2) **Exploration History:** chronological log of viewed/swiped grants, Japanese agencies (JETRO, METI, Tokyo wards), and companies.
  3) **Schedule Calendar & Alarms:** interactive monthly/agenda calendar plotting saved/torn grants by deadline with configurable reminder alarms (D-7, D-3, D-1, 3h before JST close) and visual alarm bell toggles.

3. "MY PAGE" SCREEN
- View & edit registration details, view Login ID (read-only masked/unmasked toggle) & Change Password form (with validation + Toast), view & edit Nickname (syncs to `app_users`).

4. GAMIFICATION, EASTER EGGS (Feature 5), SYSTEM STATUS & ANIMATION LAB
- Reward Box Spring Unboxing modal triggered by 4 Easter Eggs: (a) reorder wallet 3+ times -> "Neat Organizer", (b) 5 rapid taps on floating menu -> "Curious Founder", (c) Gacha spin -> "Grant Seeker", (d) first torn ticket -> "Grant Pioneer".
- Grant Passport (stamped tickets + XP Animated Chart + Accordion checklist) & Badges screen.
- `SystemStatusScreen`: queries shared `crawl_sources` (where `'grantdeck' = ANY(target_apps)`) and `crawl_logs` (`target_app = 'grantdeck'`), displaying active grant count, budget-exhausted detections, and last sync times.
- `AnimationLab` (`src/components/lab/`): isolated Replay cards covering 100% of `docs/motion_coverage_matrix.md`.

CHECKPOINT: Password gate blocks unauthorized My Info entry; Guests cannot access My Info; My Page updates profile; Animation Lab covers 100% of motion matrix; build + check:i18n + Playwright pass.
```

---

## [Step 3] 공용 Supabase 연동, Unsplash 24시간 분산 수집기, Gemini API, Python 봇, 배포

```text
Wire up real integrations safely without disturbing sibling apps in the shared Supabase database.

1. SHARED SUPABASE INTEGRATION (`src/lib/supabase.ts`)
- Connect Supabase Auth (Email/Phone/Google/Anonymous Guest) and sync profiles with `public.app_users` (`origin_app = 'grantdeck'`).
- Read grants from `public.grants` (exclude `closed` unless filtered) and Tokyo areas from `public.tokyo_areas`.
- Save torn tickets to `public.user_grant_passports` and award XP atomically via `supabase.rpc('award_user_xp', ...)`.
- Full localStorage/mock fallback when env keys are missing so the app never crashes.

2. UNSPLASH FREE-TIER 24h+ STAGGERED PHOTO SYSTEM (NO PEXELS)
- Create `src/app/api/photo/route.ts`:
  - Accepts `{ query, orientation }`.
  - Step A: Check in-memory TTL cache -> Step B: Query `public.unsplash_photo_cache` in Supabase (0 Unsplash API calls!).
  - Step C: Only on cache miss AND if our internal hourly request counter < 40 (and `X-Ratelimit-Remaining > 5`), call `https://api.unsplash.com/search/photos` server-side with `Authorization: Client-ID ${UNSPLASH_ACCESS_KEY}`, persist returned hotlink URLs (`regular`, `small`, `blur_hash`, `color`, photographer attribution, `download_location`) into `unsplash_photo_cache`, and return.
  - Step D: If rate-limited or key missing, return a category-matched cached photo or a clean `{ fallback: true, gradient, icon }` response with zero console errors.
- Create `scripts/unsplash_staggered_harvester.py` + `.github/workflows/unsplash_harvester.yml` (`cron: '0 */2 * * *'`, every 2 hours): fetches ONLY 5–8 keywords per run (~10–16 requests/2hr, safely spreading photo collection across 24+ hours well under the 50 req/hr free limit) for GrantDeck editorial themes ("tokyo office architecture", "japanese business meeting", "startup notebook desk", etc.).

3. GEMINI API ROUTE (`src/app/api/quest/route.ts`)
- Validate inputs with `zod`, call `@google/genai` (`GEMINI_MODEL`, server-only `GEMINI_API_KEY`) to match & rank real `public.grants` records against user traits & readiness score, generating localized 3-step checklists and keeping original `eligibility_quote_ja`/`deadline_quote_ja` intact (never invent fake grants). Include per-IP rate limiting + mock fallback.

4. PYTHON GRANT CRAWLER EXTENSION (`bots/grantdeck-bot/`)
- Reuse `compliance.py` (`robots.txt`) and `deduplicator.py` (NFKC). Add `pdf_extractor.py` (PyMuPDF for Japanese `公募要領` PDFs) and `status_poller.py` (daily ETag/keyword check for `公募終了`, `受付終了`, `予算上限` -> writes to `grant_revisions` and logs to `crawl_logs` with `target_app = 'grantdeck'`).

5. QA & DEPLOY
- Run `npm run build`, ESLint, TypeScript, `npm run check:i18n`, and Playwright full-flow E2E tests at `390x780`, `760x450`, `1160x760`.
- Verify Unsplash attribution links (`?utm_source=grantdeck_japan&utm_medium=referral`) and graceful fallback when `UNSPLASH_ACCESS_KEY` is unset.
- Update `README.md` with shared Supabase setup, Vercel env vars, and Unsplash compliance notes.
- Ask me which GitHub ID/email to use before committing.
```