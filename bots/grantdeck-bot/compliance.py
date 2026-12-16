"""robots.txt compliance helpers for GrantDeck crawlers."""

from __future__ import annotations

from urllib.parse import urlparse
from urllib.robotparser import RobotFileParser

import httpx

DEFAULT_UA = "GrantDeckBot/1.0 (+https://grantdeck.japan; research; respectful)"


def can_fetch(url: str, user_agent: str = DEFAULT_UA, timeout: float = 10.0) -> bool:
    parsed = urlparse(url)
    if not parsed.scheme or not parsed.netloc:
        return False
    robots_url = f"{parsed.scheme}://{parsed.netloc}/robots.txt"
    rp = RobotFileParser()
    try:
        with httpx.Client(timeout=timeout, headers={"User-Agent": user_agent}) as client:
            res = client.get(robots_url)
            if res.status_code >= 400:
                # Fail open for missing robots.txt, fail closed for hard blocks later.
                return True
            rp.parse(res.text.splitlines())
    except Exception:
        return True
    return rp.can_fetch(user_agent, url)


def polite_headers(etag: str | None = None) -> dict[str, str]:
    headers = {
        "User-Agent": DEFAULT_UA,
        "Accept": "text/html,application/pdf,application/json;q=0.9,*/*;q=0.8",
    }
    if etag:
        headers["If-None-Match"] = etag
    return headers
