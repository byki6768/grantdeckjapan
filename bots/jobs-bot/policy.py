"""Low-burden, long-term collection policy for the nonprofit GrantDeck jobs bot.

Environment variables may only make collection gentler. Hard floors and
ceilings below cannot be relaxed by configuration.
"""

from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse


def _env_float(name: str, default: float) -> float:
    try:
        value = float(os.environ.get(name, default))
    except ValueError:
        return default
    return value if value == value and value != float("inf") else default


def _env_int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, default))
    except ValueError:
        return default


USER_AGENT = (
    "GrantDeckJobsBot/1.0 "
    "(+https://grantdeckjapan.vercel.app; nonprofit job link aggregator; low-rate)"
)

# Spacing between any two outbound requests, robots.txt included.
MIN_REQUEST_GAP_SEC = max(_env_float("JOBS_REQUEST_GAP_SEC", 60), 60.0)
JITTER_MIN_SEC = 30.0
JITTER_MAX_SEC = max(_env_float("JOBS_JITTER_MAX_SEC", 90), JITTER_MIN_SEC)

# Volume limits.
MAX_SOURCES_PER_RUN = min(max(_env_int("JOBS_MAX_SOURCES_PER_RUN", 2), 1), 4)
MAX_REQUESTS_PER_DAY = min(max(_env_int("JOBS_MAX_REQUESTS_PER_DAY", 12), 1), 24)
MAX_RESPONSE_BYTES = 20 * 1024 * 1024
REQUEST_TIMEOUT_SEC = 30.0

# Cadence and failure handling.
MIN_SOURCE_INTERVAL_HOURS = 24
MAX_FAILURES_PER_DAY = min(max(_env_int("JOBS_MAX_FAILURES_PER_DAY", 3), 1), 3)
MIN_FAILURE_GAP_HOURS = 1.0
BLOCKED_PAUSE_DAYS = 7
MAX_RETRY_AFTER_HOURS = 72

DESCRIPTION_EXCERPT_CHARS = 400
RETENTION_DAYS = 30
MAX_SUMMARIES_PER_RUN = min(max(_env_int("JOBS_MAX_SUMMARIES_PER_RUN", 5), 0), 10)

# JSON-LD pages are fetched one posting at a time, so keep each visit tiny.
MAX_JSONLD_PAGES_PER_SOURCE = min(max(_env_int("JOBS_JSONLD_PAGES_PER_SOURCE", 3), 1), 5)
JSONLD_DISCOVERY_INTERVAL_DAYS = 7
JSONLD_REVISIT_DAYS = 14
JSONLD_MAX_QUEUE = 300
JSONLD_MAX_PAGE_BYTES = 5 * 1024 * 1024

ATS_HOSTS = {
    "greenhouse": "boards-api.greenhouse.io",
    "lever": "api.lever.co",
}

# Large job portals are never collected.
BLOCKED_PORTAL_DOMAINS = (
    "rikunabi.com",
    "r-agent.com",
    "mynavi.jp",
    "doda.jp",
    "indeed.com",
    "indeed.jp",
    "en-japan.com",
    "bizreach.jp",
    "wantedly.com",
    "linkedin.com",
    "glassdoor.com",
    "glassdoor.jp",
    "townwork.net",
    "baitoru.com",
    "type.jp",
    "green-japan.com",
    "daijob.com",
    "gaijinpot.com",
    "career-cross.com",
    "kyujinbox.com",
    "stanby.com",
)


SOURCE_TYPES = (*ATS_HOSTS, "json_ld")


def is_blocked_portal(url_or_host: str) -> bool:
    value = url_or_host.strip().lower()
    host = urlparse(value).hostname if "://" in value else value
    host = (host or "").rstrip(".")
    if any(host == d or host.endswith(f".{d}") for d in BLOCKED_PORTAL_DOMAINS):
        return True
    # HERP's cross-company portal is blocked; per-company /v1/ pages are allowed.
    if host in {"herp.careers", "www.herp.careers"} and "://" in value:
        return not urlparse(value).path.startswith("/v1/")
    return False


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def parse_ts(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


def start_of_utc_day(moment: datetime) -> datetime:
    return datetime(moment.year, moment.month, moment.day, tzinfo=timezone.utc)


def next_success_at(interval_hours: int | None, now: datetime) -> datetime:
    hours = max(int(interval_hours or MIN_SOURCE_INTERVAL_HOURS), MIN_SOURCE_INTERVAL_HOURS)
    return now + timedelta(hours=hours)


def failures_today(window: str | None, count: int | None, now: datetime) -> int:
    started = parse_ts(window)
    if not started or started < start_of_utc_day(now):
        return 0
    return int(count or 0)


def next_failure_at(
    window: str | None,
    count: int | None,
    now: datetime,
    retry_after_sec: float | None = None,
) -> tuple[datetime, datetime, int]:
    """Exponential backoff: 1h, 2h, 4h... then wait for the next UTC day."""
    day = start_of_utc_day(now)
    used = failures_today(window, count, now) + 1
    if used >= MAX_FAILURES_PER_DAY:
        nxt = max(day + timedelta(days=1, minutes=30),
                  now + timedelta(hours=MIN_FAILURE_GAP_HOURS))
    else:
        nxt = now + timedelta(hours=MIN_FAILURE_GAP_HOURS * (2 ** (used - 1)))
    if retry_after_sec:
        capped = min(retry_after_sec, MAX_RETRY_AFTER_HOURS * 3600)
        nxt = max(nxt, now + timedelta(seconds=capped))
    return nxt, day, used


def blocked_until(now: datetime) -> datetime:
    return now + timedelta(days=BLOCKED_PAUSE_DAYS)


def policy_summary() -> str:
    return (
        f"gap>={MIN_REQUEST_GAP_SEC:g}s+{JITTER_MIN_SEC:g}-{JITTER_MAX_SEC:g}s, "
        f"sources/run<={MAX_SOURCES_PER_RUN}, requests/day<={MAX_REQUESTS_PER_DAY}, "
        f"per-source>={MIN_SOURCE_INTERVAL_HOURS}h, failures/day<={MAX_FAILURES_PER_DAY}"
    )
