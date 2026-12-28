# GrantDeck Japan — Agent Memory

Nonprofit PWA for Japanese subsidies (`補助金`), grants (`助成金`), contests, and Tokyo municipal programs.
Stack: Next.js (App Router, TypeScript), Tailwind CSS, Framer Motion, Zustand, Lucide, Supabase (shared), Vercel, Serwist PWA.

## Non-negotiable rules

1. **Shared Supabase Hub ("Japan Quest Hub")** — one PostgreSQL project with Pick-N-Go Tokyo and DropWallet Japan.
   - Shared (read carefully; never drop/break): `tokyo_areas`, `app_users` (SSO, `xp_total`, `level`, `badges`, `profile_traits`, 72h guest), `crawl_sources` (`'grantdeck' = ANY(target_apps)`), `crawl_logs` (`target_app = 'grantdeck'`), `unsplash_photo_cache`, RPC `award_user_xp`.
   - GrantDeck-owned only: `grants`, `grant_revisions`, `user_grant_passports`, `user_my_info_vault` (`app_name = 'grantdeck'`), `job_crawl_sources`, `jobs`, `job_crawl_logs`.
   - Never touch: `events`, `saved_routes`, `drops`, `drop_user_reports`, `user_drop_passports`.

2. **100% English codebase** — filenames, folders, code, types, SQL identifiers, comments, commits. Non-English drafts live in `docs/` or `src/legacy_non_english/`.

3. **i18n cycle** — `ja` (default) → `en` → `ko` → `ja`, 0ms via Zustand. Key parity enforced by `npm run check:i18n`.

4. **Three separated layouts** — `src/layouts/mobile_portrait/` (default SSR), `mobile_landscape/`, `desktop/`. Presentation only in layouts; logic in `src/hooks/` and `src/lib/`.

5. **Unsplash only** — no Pexels. Serve via `unsplash_photo_cache` + `images.unsplash.com` hotlinks with photographer attribution + UTM. Hard ≤45 API calls / rolling hour.
6. **Polite collection** — never hammer official sites or Gemini/Unsplash. Honor J-Grants ≤10 req/s as a universal ceiling; operate far slower (≥60s between any official requests + same-host jitter). On failure ≤6 retries / UTC day ≥1h apart. Goal is a 30-day corpus for analysis, not realtime freshness.
   - Nonprofit policy: minimize burden on every data source and favor long-term sustainable collection over freshness or volume. Enforce limits in code.
   - Jobs pipeline (`bots/jobs-bot/`): see `docs/09_grantdeckjapan_update for cursor.md`. Fail-closed robots, ≥60s + jitter, ≥24h per source, capped daily requests, redirect-only apply links.

7. **HUD / access**
   - S00 Intro: sound default OFF; bottom-right `"Skip"` always English; no Logout.
   - Logout top-right on every screen except Intro, Login, Sign-Up.
   - My Info: members only, password re-confirm gate.
   - My Page: registration / ID / password / nickname.

8. **Workflow** — mock-first → localhost → ask GitHub ID/email before any `git commit`.

## Design vibe

Sunlit Editorial & Tactile Stationery: canvas `#FAF7F2`, ivory `#FFF6E8`, mint `#ECFDF5`, surface `#FFFFFF`, ink `#1E293B` / `#64748B`, emerald `#0D9488`, stamp gold `#D97706`.
Motion: spring stiffness 300–340, damping 26–30; micro 0.15–0.2s; rewards 0.5–2.0s; respect `prefers-reduced-motion`; touch targets ≥ 44px.
Fonts: Plus Jakarta Sans + Noto Sans JP; Pretendard fallback for Korean.

## Screen state machine

`intro → lobby → login | signup | guestGate → eligibilityFlip → readinessDial → aiLoading → swipeDeck → grantReport | jobs → myInfoGate → myInfo | myPage | grantPassport | badges | systemStatus | animationLab`

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
