# GrantDeck Japan

Commercial PWA for Japanese subsidies (`補助金`), grants (`助成金`), contests, and Tokyo municipal programs.

Part of **Japan Quest Hub** — shares Supabase project `pickngojapan` (`tkbgiirndrzozjyhszmg`) with Pick-N-Go Tokyo and DropWallet Japan.

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS · Framer Motion · Zustand · Supabase · Serwist · Gemini 2.5 Flash · Unsplash · Vercel · GitHub Actions

## Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

### Required env

| Variable | Where | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Client + server | Shared hub URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client + server | Public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server / bots / Actions only | **Never** expose to the browser |
| `GEMINI_API_KEY` | Server (`/api/quest`) | Optional; mock rank fallback if unset |
| `GEMINI_MODEL` | Server | Preferred first model (default `gemini-2.5-flash`) |
| `GEMINI_MODELS` | Server | Comma-separated 5+ models; round-robin start + sequential failover on connection/overload errors |
| `UNSPLASH_ACCESS_KEY` | Server / harvester | Optional; cache + gradient fallback if unset |

### Vercel

Production: **https://grantdeckjapan.vercel.app** (Vercel project `byki6768/grantdeckjapan`, GitHub `byki6768/grantdeckjapan`).

1. Env vars are set for Production / Preview / Development on this project.
2. Supabase Auth → Redirect URLs:
   - `http://localhost:3000/**`
   - `https://grantdeckjapan.vercel.app/**`
3. Local CLI must be logged in as `byki6768` (`npx vercel whoami`) and linked to `byki6768/grantdeckjapan`.
4. If Deployment Protection is on, disable it for a public PWA under Project → Deployment Protection.

### GitHub Actions secrets

Required for scheduled bots (repo → Settings → Secrets and variables → Actions):

- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `UNSPLASH_ACCESS_KEY` (harvester only)

If these are missing, workflows skip crawl/harvest steps with a warning instead of failing the run (no failure-mail spam). Soft-exit also applies inside the Python bots.

Workflows:

- `.github/workflows/unsplash_harvester.yml` — `0 */2 * * *` (~6 keywords / run, hard ≤45/hr)
- `.github/workflows/grantdeck_kanto_ingest.yml` — hourly polite listing ingest (≤1 source, ≥60s host gaps)
- `.github/workflows/grantdeck_status_poller.yml` — daily seed + ETag/keyword poll (≥60s gaps)

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Local development |
| `npm run build` | Production build |
| `npm run check:i18n` | ja/en/ko key parity |
| `npm run test:e2e` | Playwright (390×780 / 760×450 / 1160×760) |

## API routes (Step 3)

| Route | Role |
| --- | --- |
| `POST /api/quest` | Gemini (+ local) grant match with mock fallback |
| `GET/POST /api/photo` | Memory → `unsplash_photo_cache` → Unsplash (hard ≤45/hr) |
| `POST /api/passport/tear` | Passport upsert + `award_user_xp` RPC |
| `POST /api/auth/sync-profile` | Upsert `app_users` (`origin_app = 'grantdeck'`) |

## Unsplash compliance

- No Pexels. No image re-hosting — only `images.unsplash.com` hotlinks.
- Always show `Photo by [Name] on Unsplash` with `utm_source=grantdeck_japan&utm_medium=referral`.
- Hard ceiling: ≤45 Unsplash API calls per rolling hour (app + harvester).
- Harvester failures: ≤6 retries / UTC day, ≥1 hour apart (30-day corpus, not realtime).
- If the key is missing or rate-limited, return a gradient placeholder with **zero** console errors.

## Crawl / Gemini politeness

- Official sites (J-Grants ≤10/s ceiling, applied to **all** hosts): ≥60s between any requests + same-host jitter; tiny hourly batches for a 30-day corpus.
- Collection failures: ≤6 retries / UTC day, ≥1 hour apart (`crawl_policy` + `crawl_sources` fail budget).
- Gemini quest ranking: sequential model failover with a polite gap (default 2.5s) — never burst.

## Python bots

See `bots/grantdeck-bot/README.md` and `scripts/unsplash_staggered_harvester.py`.

## Shared Supabase guardrails

Never drop or break sibling tables (`events`, `saved_routes`, DropWallet tables). GrantDeck owns `grants`, `grant_revisions`, `user_grant_passports`, `user_my_info_vault`. Filter crawls with `'grantdeck' = ANY(target_apps)` and `target_app = 'grantdeck'`.

## Docs

Planning/design drafts (Korean) live under `docs/`. English agent rules: `AGENTS.md`, `.cursor/rules/grantdeck-standards.mdc`.

- **DropWallet / hub handoff white paper:** [`docs/07_GrantDeck_Japan_completion_whitepaper_for_DropWallet.md`](docs/07_GrantDeck_Japan_completion_whitepaper_for_DropWallet.md) — completion status, shared Supabase guards, UI/UX lessons.
- **Jobs pipeline:** [`docs/09_grantdeckjapan_update for cursor.md`](docs/09_grantdeckjapan_update%20for%20cursor.md) and [`bots/jobs-bot/`](bots/jobs-bot/README.md) — low-rate ATS and JSON-LD job collection.
- **Universal app development standard:** [`docs/08_Universal_App_Development_Standard.md`](docs/08_Universal_App_Development_Standard.md) — GrantDeck analysis + reusable contracts for the next app.
