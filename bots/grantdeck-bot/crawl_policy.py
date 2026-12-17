"""GrantDeck crawl / API politeness policy (30-day corpus, not realtime).

Hard rules:
1. Never hammer official sites — long per-host gaps, tiny batches.
2. On collection failure: retry at most 6 times / UTC day, ≥1 hour apart.
3. Prefer slow steady collection over freshness.
"""

from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone

# --- Official site politeness -------------------------------------------------
# Minimum seconds between requests to the same host (plus jitter).
HOST_BASE_DELAY_SEC = float(os.environ.get("GRANTDECK_HOST_DELAY_SEC", "60"))
HOST_JITTER_SEC = float(os.environ.get("GRANTDECK_HOST_JITTER_SEC", "90"))
# Status poller gap between grant URL checks
STATUS_GAP_SEC = float(os.environ.get("GRANTDECK_STATUS_GAP_SEC", "60"))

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
