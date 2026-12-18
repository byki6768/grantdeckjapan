"""GrantDeck crawl / API politeness policy (30-day corpus, not realtime).

Hard rules:
1. Never hammer official sites — long per-host gaps, tiny batches.
2. Respect published ceilings such as J-Grants ≤10 requests/second on ALL hosts
   (our defaults are far slower: ≥60s same-host + global spacing).
3. On collection failure: retry at most 6 times / UTC day, ≥1 hour apart.
4. Prefer slow steady collection over freshness — build ~30 days, then maintain.
"""

from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone

# --- Official site rate ceilings ---------------------------------------------
# J-Grants documents a max of 10 requests/second. Apply that ceiling universally
# as a hard floor for every official host (we stay well under it).
MAX_REQUESTS_PER_SEC = float(os.environ.get("GRANTDECK_MAX_REQ_PER_SEC", "10"))
MIN_ANY_REQUEST_INTERVAL_SEC = max(1.0 / max(MAX_REQUESTS_PER_SEC, 0.1), 0.1)

# Same-host gap for the 30-day corpus (orders of magnitude under 10/sec).
HOST_BASE_DELAY_SEC = float(os.environ.get("GRANTDECK_HOST_DELAY_SEC", "60"))
HOST_JITTER_SEC = float(os.environ.get("GRANTDECK_HOST_JITTER_SEC", "90"))

# Absolute floor: never faster than the published 10/sec ceiling, even if env
# accidentally sets a tiny HOST delay.
EFFECTIVE_HOST_DELAY_SEC = max(HOST_BASE_DELAY_SEC, MIN_ANY_REQUEST_INTERVAL_SEC)

# Spacing between ANY official-site requests (all hosts). Defaults to the same
# ≥60s corpus pace so status polls and multi-host runs stay gentle.
GLOBAL_CORPUS_INTERVAL_SEC = float(
    os.environ.get("GRANTDECK_GLOBAL_INTERVAL_SEC", str(EFFECTIVE_HOST_DELAY_SEC))
)
EFFECTIVE_GLOBAL_INTERVAL_SEC = max(
    GLOBAL_CORPUS_INTERVAL_SEC,
    EFFECTIVE_HOST_DELAY_SEC,
    MIN_ANY_REQUEST_INTERVAL_SEC,
)

# Status poller gap between grant URL checks (also ≥ host / global pace).
STATUS_GAP_SEC = float(os.environ.get("GRANTDECK_STATUS_GAP_SEC", "60"))
EFFECTIVE_STATUS_GAP_SEC = max(STATUS_GAP_SEC, EFFECTIVE_GLOBAL_INTERVAL_SEC)

# robots.txt cache TTL — avoid re-hitting /robots.txt on every page.
ROBOTS_CACHE_TTL_SEC = float(os.environ.get("GRANTDECK_ROBOTS_CACHE_TTL_SEC", "3600"))

# Tiny hourly batches — spread work across 24h intentionally
MAX_SOURCES_PER_RUN = int(os.environ.get("GRANTDECK_INGEST_MAX_SOURCES", "1"))
MAX_PAGES_PER_SOURCE = int(os.environ.get("GRANTDECK_INGEST_MAX_PAGES", "4"))
MAX_NEW_GRANTS_PER_SOURCE = int(os.environ.get("GRANTDECK_INGEST_MAX_GRANTS", "3"))
MAX_STATUS_GRANTS_PER_RUN = int(os.environ.get("GRANTDECK_STATUS_MAX_GRANTS", "12"))

# Success cadence (hours) — still gentle even when healthy
DEFAULT_SUCCESS_INTERVAL_HOURS = int(
    os.environ.get("GRANTDECK_SUCCESS_INTERVAL_HOURS", "36")
)

# --- Failure retry (≤6 / day, ≥1h apart) --------------------------------------
MAX_FAIL_RETRIES_PER_DAY = int(os.environ.get("GRANTDECK_MAX_FAIL_RETRIES_DAY", "6"))
MIN_FAIL_RETRY_HOURS = float(os.environ.get("GRANTDECK_MIN_FAIL_RETRY_HOURS", "1"))

# --- Unsplash API (hard ≤45 / rolling hour) -----------------------------------
UNSPLASH_HOURLY_HARD_CAP = int(os.environ.get("UNSPLASH_HOURLY_HARD_CAP", "45"))
UNSPLASH_REMAINING_ABORT = int(os.environ.get("UNSPLASH_REMAINING_ABORT", "5"))
UNSPLASH_HARVEST_PER_RUN = int(os.environ.get("UNSPLASH_HARVEST_PER_RUN", "6"))
UNSPLASH_INTER_REQUEST_SEC = float(os.environ.get("UNSPLASH_INTER_REQUEST_SEC", "8"))


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def start_of_utc_day(moment: datetime | None = None) -> datetime:
    m = moment or utc_now()
    return datetime(m.year, m.month, m.day, tzinfo=timezone.utc)


def next_utc_midnight(moment: datetime | None = None) -> datetime:
    return start_of_utc_day(moment) + timedelta(days=1)


def reset_fail_window_if_needed(
    fail_window_start: str | None,
    fail_count_day: int | None,
    *,
    now: datetime | None = None,
) -> tuple[datetime, int]:
    """Return (window_start, count) reset when the UTC day rolls."""
    moment = now or utc_now()
    day_start = start_of_utc_day(moment)
    if not fail_window_start:
        return day_start, 0
    try:
        window = datetime.fromisoformat(fail_window_start.replace("Z", "+00:00"))
    except ValueError:
        return day_start, 0
    if window < day_start:
        return day_start, 0
    return window, int(fail_count_day or 0)


def schedule_after_failure(
    fail_window_start: str | None,
    fail_count_day: int | None,
    *,
    now: datetime | None = None,
) -> tuple[datetime, datetime, int, bool]:
    """
    Compute next_crawl_at after a failed fetch.

    Returns:
      next_crawl_at, new_fail_window_start, new_fail_count, allowed
      If allowed is False, daily budget is exhausted (scheduled to next UTC day).
    """
    moment = now or utc_now()
    window, count = reset_fail_window_if_needed(
        fail_window_start, fail_count_day, now=moment
    )
    next_count = count + 1
    if next_count > MAX_FAIL_RETRIES_PER_DAY:
        # Exhausted — wait until next UTC day (+ small buffer)
        nxt = next_utc_midnight(moment) + timedelta(minutes=15)
        return nxt, window, count, False

    delay_h = max(MIN_FAIL_RETRY_HOURS, 1.0)
    nxt = moment + timedelta(hours=delay_h)
    return nxt, window, next_count, True


def schedule_after_success(
    interval_hours: int | None,
    *,
    now: datetime | None = None,
) -> datetime:
    moment = now or utc_now()
    hours = max(int(interval_hours or DEFAULT_SUCCESS_INTERVAL_HOURS), 24)
    return moment + timedelta(hours=hours)


def policy_summary() -> str:
    return (
        f"ceiling≤{MAX_REQUESTS_PER_SEC:g}/s (legal floor {MIN_ANY_REQUEST_INTERVAL_SEC:.2f}s), "
        f"any-host≥{EFFECTIVE_GLOBAL_INTERVAL_SEC:g}s, "
        f"same-host≥{EFFECTIVE_HOST_DELAY_SEC:g}s+jitter≤{HOST_JITTER_SEC:g}s, "
        f"batch≤{MAX_SOURCES_PER_RUN} source / ≤{MAX_PAGES_PER_SOURCE} pages / "
        f"≤{MAX_NEW_GRANTS_PER_SOURCE} grants, fail≤{MAX_FAIL_RETRIES_PER_DAY}/day"
    )
