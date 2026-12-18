"""robots.txt compliance helpers for GrantDeck crawlers.

Fetches are rate-gated and cached so robots.txt never bursts past the
universal ≤10 req/s ceiling (or our much slower corpus delays).
"""

from __future__ import annotations

import threading
import time
from urllib.parse import urlparse
from urllib.robotparser import RobotFileParser

import httpx

from crawl_policy import ROBOTS_CACHE_TTL_SEC

DEFAULT_UA = "GrantDeckBot/1.0 (+https://grantdeck.japan; research; respectful)"

_lock = threading.Lock()
# host -> (monotonic_expires, RobotFileParser | None meaning fail-open)
_robots_cache: dict[str, tuple[float, RobotFileParser | None]] = {}


def polite_headers(etag: str | None = None) -> dict[str, str]:
    headers = {
        "User-Agent": DEFAULT_UA,
        "Accept": "text/html,application/pdf,application/json;q=0.9,*/*;q=0.8",
    }
    if etag:
        headers["If-None-Match"] = etag
    return headers


def _host_key(url: str) -> str | None:
    parsed = urlparse(url)
    if not parsed.scheme or not parsed.netloc:
        return None
    return f"{parsed.scheme}://{parsed.netloc}".lower()


def can_fetch(
    url: str,
    user_agent: str = DEFAULT_UA,
    timeout: float = 10.0,
    *,
    wait_fn=None,
) -> bool:
    """Return True when robots.txt allows this URL for our UA.

    wait_fn: optional callable() invoked before the robots HTTP GET so the
    shared PoliteFetcher / rate gate can enforce spacing.
    """
    origin = _host_key(url)
    if not origin:
        return False

    now = time.monotonic()
    with _lock:
        cached = _robots_cache.get(origin)
        if cached and cached[0] > now:
            rp = cached[1]
            return True if rp is None else rp.can_fetch(user_agent, url)

    robots_url = f"{origin}/robots.txt"
    if wait_fn is not None:
        wait_fn()

    rp = RobotFileParser()
    try:
        with httpx.Client(timeout=timeout, headers={"User-Agent": user_agent}) as client:
            res = client.get(robots_url)
            if res.status_code >= 400:
                # Fail open for missing robots.txt.
                with _lock:
                    _robots_cache[origin] = (now + ROBOTS_CACHE_TTL_SEC, None)
                return True
            rp.parse(res.text.splitlines())
    except Exception:
        with _lock:
            _robots_cache[origin] = (now + ROBOTS_CACHE_TTL_SEC, None)
        return True

    with _lock:
        _robots_cache[origin] = (now + ROBOTS_CACHE_TTL_SEC, rp)
    return rp.can_fetch(user_agent, url)


def clear_robots_cache() -> None:
    with _lock:
        _robots_cache.clear()
