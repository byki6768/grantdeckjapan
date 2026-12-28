# GrantDeck Jobs Bot

Low-rate collector for Japanese job postings from public Greenhouse and Lever job boards
and from schema.org `JobPosting` JSON-LD on company career pages.
GrantDeck Japan is nonprofit, so protecting the data sources comes before freshness or volume.

## Policy (enforced in `policy.py` and `fetcher.py`)

- Serial requests only, at least 60s apart plus 30–90s jitter. `robots.txt` counts as a request.
- A longer `Crawl-delay` in `robots.txt` is honored.
- `robots.txt` fails closed. Only 404/410 are treated as "no restrictions".
- At most 2 sources per run (hard cap 4) and 12 requests per rolling 24h (hard cap 24).
- Each source is collected at most once every 24h.
- Conditional GET with `ETag` / `Last-Modified`.
- No immediate retries. Up to 3 failures per source per UTC day, backing off 1h, 2h, then the next day.
- 429/503 honor `Retry-After`, stop the run, and cool down later runs.
- 401/403/404/410 and `robots.txt` disallow pause the source for 7 days.
- Redirects are not followed. Large job portals are blocked. No proxies or IP rotation.
- Only a 400-character excerpt and the original `https` apply link are stored.
- Inactive jobs and logs older than 30 days are removed.

Environment variables can only make collection gentler or move within the hard caps:
`JOBS_REQUEST_GAP_SEC`, `JOBS_JITTER_MAX_SEC`, `JOBS_MAX_SOURCES_PER_RUN`,
`JOBS_MAX_REQUESTS_PER_DAY`, `JOBS_MAX_FAILURES_PER_DAY`, `JOBS_MAX_SUMMARIES_PER_RUN`,
`JOBS_JSONLD_PAGES_PER_SOURCE`.

## JSON-LD sources

`target_identifier` is an `https` career listing page or a `sitemap.xml`. Only same-host links
are followed. Set `crawl_cursor.url_pattern` to a regex when job links do not sit directly
under the listing path.

- The listing or sitemap is re-read at most every 7 days; one extra listing page or child
  sitemap is read per visit.
- Up to 3 posting pages (hard cap 5) are opened per visit, and progress is kept in `crawl_cursor`.
- A posting page is revisited no sooner than every 14 days.
- Postings are deactivated on 404/410 or once `validThrough` has passed. Stored deadlines are
  expired locally without any request.

## Usage

```bash
pip install -r bots/jobs-bot/requirements.txt

# Offline tests and offline dry-run (no network)
python -m unittest discover -s bots/jobs-bot/tests
python bots/jobs-bot/run_jobs.py --dry-run

# One real source, kept in memory (takes a few minutes because of the spacing)
python bots/jobs-bot/run_ats.py --live-sample
python bots/jobs-bot/run_jobs.py --live-jsonld-sample

# After applying supabase/migrations/20261228070000_jobs_pipeline.sql
python bots/jobs-bot/run_jobs.py --seed
python bots/jobs-bot/run_jobs.py [--only ats|json_ld]
```

`.github/workflows/grantdeck_jobs_ingest.yml` runs the collector once daily at 04:45 JST.

Requires `NEXT_PUBLIC_SUPABASE_URL` (or `SUPABASE_URL`) and `SUPABASE_SERVICE_ROLE_KEY`.

## Sources

`sample_sources.json` lists example boards and `sample_jsonld_sources.json` lists example
career pages. Set `assume_japan` to `true` only for Japan-only
boards whose postings use vague locations such as `Hybrid`.

## Container

```bash
docker build -t grantdeck-jobs-bot bots/jobs-bot
```

The image can run as a scheduled job in `asia-northeast1`. Keep it to one run per day
(two at most) and never run instances in parallel.
