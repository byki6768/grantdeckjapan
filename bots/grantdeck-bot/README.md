# GrantDeck Python bots

Respectful crawl helpers for the shared Japan Quest Hub Supabase project.

## Modules

| File | Role |
| --- | --- |
| `compliance.py` | `robots.txt` gate + polite headers / ETag |
| `deduplicator.py` | NFKC URL + title keys |
| `pdf_extractor.py` | PyMuPDF extraction of `応募資格` / `公募期間` / amount sections |
| `status_poller.py` | Daily status keywords (`公募終了`, `予算上限`, …) → `grant_revisions` + `crawl_logs` |
| `seed_sources_and_grants.py` | Idempotent seed of GrantDeck `crawl_sources` + reference grants |

## Local run

```bash
cd bots/grantdeck-bot
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
# Export the same vars as `.env.local` (never commit secrets)
python seed_sources_and_grants.py
python status_poller.py
```

Never write sibling tables (`events`, `drops`, …). Always set `crawl_logs.target_app = 'grantdeck'`.
