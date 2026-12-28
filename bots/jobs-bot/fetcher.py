"""Serial, rate-gated HTTP client for the jobs bot.

Every outbound request (robots.txt included) passes one gate. Redirects are
not followed, and there are no automatic retries.
"""

from __future__ import annotations

import random
import time
from dataclasses import dataclass
from email.utils import parsedate_to_datetime
from typing import Callable
from urllib.parse import urlparse
from urllib.robotparser import RobotFileParser

import httpx

import policy


class BudgetExhausted(Exception):
    """Raised before a request that would exceed the daily request budget."""


@dataclass
class Response:
    url: str
    status: int
    body: bytes = b""
    etag: str | None = None
    last_modified: str | None = None
    retry_after_sec: float | None = None
    reason: str | None = None


def parse_retry_after(value: str | None) -> float | None:
    if not value:
        return None
    value = value.strip()
    if value.isdigit():
        return float(value)
    try:
        when = parsedate_to_datetime(value)
    except (TypeError, ValueError):
        return None
    return max((when - policy.utc_now()).total_seconds(), 0.0)


class JobsFetcher:
    def __init__(
        self,
        *,
        budget: int = policy.MAX_REQUESTS_PER_DAY,
        transport: httpx.BaseTransport | None = None,
        sleep: Callable[[float], None] = time.sleep,
        clock: Callable[[], float] = time.monotonic,
        initial_wait_sec: float = 0.0,
    ) -> None:
        self.budget = max(min(budget, policy.MAX_REQUESTS_PER_DAY), 0)
        self.requests_made = 0
        self._sleep = sleep
        self._clock = clock
        self._last: float | None = None
        self._robots: dict[str, RobotFileParser | str | None] = {}
        self._robots_retry: dict[str, float | None] = {}
        self._crawl_delay: dict[str, float] = {}
        self._client = httpx.Client(
            timeout=policy.REQUEST_TIMEOUT_SEC,
            follow_redirects=False,
            transport=transport,
            headers={"User-Agent": policy.USER_AGENT},
        )
        if initial_wait_sec > 0:
            self._sleep(initial_wait_sec)

    def close(self) -> None:
        self._client.close()

    @property
    def remaining(self) -> int:
        return self.budget - self.requests_made

    def _gate(self, host: str) -> None:
        if self.requests_made >= self.budget:
            raise BudgetExhausted("daily request budget exhausted")
        if self._last is not None:
            base = max(policy.MIN_REQUEST_GAP_SEC, self._crawl_delay.get(host, 0.0))
            gap = base + random.uniform(policy.JITTER_MIN_SEC, policy.JITTER_MAX_SEC)
            wait = gap - (self._clock() - self._last)
            if wait > 0:
                self._sleep(wait)
        self.requests_made += 1

    def _get(self, url: str, headers: dict[str, str],
             max_bytes: int = policy.MAX_RESPONSE_BYTES) -> Response:
        host = (urlparse(url).hostname or "").lower()
        self._gate(host)
        try:
            with self._client.stream("GET", url, headers=headers) as res:
                chunks: list[bytes] = []
                size = 0
                for chunk in res.iter_bytes():
                    size += len(chunk)
                    if size > min(max_bytes, policy.MAX_RESPONSE_BYTES):
                        return Response(url, res.status_code, reason="response_too_large")
                    chunks.append(chunk)
                return Response(
                    url=url,
                    status=res.status_code,
                    body=b"".join(chunks),
                    etag=res.headers.get("ETag"),
                    last_modified=res.headers.get("Last-Modified"),
                    retry_after_sec=parse_retry_after(res.headers.get("Retry-After")),
                )
        except httpx.HTTPError as exc:
            return Response(url, 0, reason=f"network_error:{type(exc).__name__}")
        finally:
            self._last = self._clock()

    def requests_needed(self, url: str) -> int:
        parsed = urlparse(url)
        origin = f"{parsed.scheme}://{parsed.netloc}".lower()
        return 1 if origin in self._robots else 2

    def _robots_check(self, url: str) -> str | None:
        parsed = urlparse(url)
        host = (parsed.hostname or "").lower()
        origin = f"{parsed.scheme}://{parsed.netloc}".lower()
        if origin not in self._robots:
            # Never spend the last request on robots.txt alone.
            if self.remaining < 2:
                raise BudgetExhausted("daily request budget exhausted")
            res = self._get(f"{origin}/robots.txt", {"Accept": "text/plain"})
            if not res.reason and res.status in (404, 410):
                self._robots[origin] = None
            elif res.reason or not 200 <= res.status < 300:
                self._robots[origin] = f"robots_unavailable:{res.reason or res.status}"
                self._robots_retry[origin] = res.retry_after_sec
            else:
                parser = RobotFileParser()
                parser.parse(res.body.decode("utf-8", errors="replace").splitlines())
                self._robots[origin] = parser
                delay = parser.crawl_delay(policy.USER_AGENT)
                if delay:
                    self._crawl_delay[host] = float(delay)
        cached = self._robots[origin]
        if isinstance(cached, str):
            return cached
        if cached is not None and not cached.can_fetch(policy.USER_AGENT, url):
            return "robots_disallow"
        return None

    def fetch(
        self,
        url: str,
        *,
        accept: str = "application/json",
        etag: str | None = None,
        last_modified: str | None = None,
        max_bytes: int = policy.MAX_RESPONSE_BYTES,
    ) -> Response:
        parsed = urlparse(url)
        if parsed.scheme != "https" or not parsed.hostname:
            return Response(url, 0, reason="invalid_url")
        if policy.is_blocked_portal(url):
            return Response(url, 0, reason="blocked_portal")
        denied = self._robots_check(url)
        if denied:
            origin = f"{parsed.scheme}://{parsed.netloc}".lower()
            return Response(url, 0, reason=denied, retry_after_sec=self._robots_retry.get(origin))
        headers = {"Accept": accept}
        if etag:
            headers["If-None-Match"] = etag
        if last_modified:
            headers["If-Modified-Since"] = last_modified
        return self._get(url, headers, max_bytes)
