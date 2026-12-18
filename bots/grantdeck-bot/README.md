# GrantDeck Python bots

Respectful crawl helpers for the shared Japan Quest Hub Supabase project.

**Product goal:** a 30-day rolling corpus for analysis — not realtime freshness.
Never stress official sites or third-party APIs.

## Politeness policy (hard)

| Rule | Default |
| --- | --- |
| Published ceiling (J-Grants, applied to **all** hosts) | ≤10 requests / second (`GRANTDECK_MAX_REQ_PER_SEC`) |
| Legal spacing floor | ≥0.1s (1/10s) — never exceed the ceiling |
| Corpus spacing (any host) | ≥60s between official-site requests (`GRANTDECK_GLOBAL_INTERVAL_SEC`) |
| Same-host gap (corpus) | ≥60s + up to 90s jitter (`polite_fetch` / `crawl_policy`) |
| robots.txt | Cached ~1h; fetches go through the same rate gate |
| Ingest batch | ≤1 source / run, ≤4 listing pages, ≤3 new grants |
| Status poll | ≤12 grants / day via `PoliteFetcher` (same gaps) |
| On failure | ≤6 retries / UTC day, ≥1 hour apart → then wait until next UTC day |
| Success cadence | ≥24–36h before the same source is due again |
| Unsplash | Hard ≤45 API calls / rolling hour; harvester ~6 keywords / 2h |

J-Grants documents a 10 req/s limit. GrantDeck keeps that as a universal hard ceiling,
then runs much slower (≥60s same-host) so the first month of data accumulates gently.

## Modules

| File | Role |
| --- | --- |
| `crawl_policy.py` | Shared delays, 10/s ceiling, batch caps, fail-budget scheduler |
| `compliance.py` | Cached `robots.txt` gate + polite headers / ETag |
| `deduplicator.py` | NFKC URL + title keys |
| `pdf_extractor.py` | PyMuPDF extraction of `応募資格` / `公募期間` / amount sections |
| `polite_fetch.py` | Global ≤10/s + per-host ≥60s + jitter |
| `listing_ingest.py` | Hourly due-source claim → `grants` + `crawl_logs` |
| `status_poller.py` | Daily gentle status keywords → `grant_revisions` + `crawl_logs` |
| `seed_sources_and_grants.py` | National seed sources + reference grants |
| `seed_kanto_sources.py` | Wave-1 + Wave-2 Kanto sources (prefs + major/priority cities) |
| `kanto_coverage_report.py` | Reuse-first gap report (city × topic) before seeding |
| `supabase_env.py` | Shared Supabase credential loader |

## Scheduling

- **Hourly** `grantdeck_kanto_ingest.yml` — seed Kanto + polite ingest (spread via `next_crawl_at`)
- **Daily** `grantdeck_status_poller.yml` — seed + status poll with ≥60s gaps
- **Every 2h** `unsplash_harvester.yml` — staggered Unsplash cache fill (≤45/hr)

`crawl_sources.fail_count_day` / `fail_window_start` enforce the daily fail budget.

## Local run

```bash
cd bots/grantdeck-bot
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
# Export the same vars as `.env.local` (never commit secrets)
python seed_sources_and_grants.py
python kanto_coverage_report.py   # reuse gate — review gaps before/after seed
python seed_kanto_sources.py      # upsert Wave-1+2; staggered next_crawl_at
python listing_ingest.py          # ≤1 source / run, ≥60s gaps
python status_poller.py
```

### Wave-2 Kanto (reuse-first)

- Quest already OR-matches nationwide + prefecture + city grants — empty city corpus still surfaces pref/national rows.
- `kanto_coverage_report.py` lists city×topic gaps; prefer reuse when pref/nationwide already covers the topic.
- Wave-2 city sources (Sagamihara, Yokosuka, Fujisawa, Funabashi, Matsudo, Kashiwa, Ichikawa, Kawaguchi, Kawagoe, Tokorozawa, Koshigaya) use `stagger_hours` 25–45 so they share the 24h+ queue with Wave-1 — **do not** raise `MAX_SOURCES_PER_RUN` above 1.
- UI `/api/areas` returns all `picker_visible` Kanto cities (not only the Wave-1 four).

Never write sibling tables (`events`, `drops`, …). Always set `crawl_logs.target_app = 'grantdeck'`.
Filter sources with `'grantdeck' = ANY(target_apps)`.
