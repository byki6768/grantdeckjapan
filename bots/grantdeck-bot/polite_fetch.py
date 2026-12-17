"""Host-aware polite HTTP fetch for GrantDeck crawlers.

Never stress source sites: one request per host at a time, ≥60s + jitter gap.
"""

from __future__ import annotations

import random
import threading
import time
from dataclasses import dataclass
from urllib.parse import urlparse

import httpx

from compliance import can_fetch, polite_headers
from crawl_policy import HOST_BASE_DELAY_SEC, HOST_JITTER_SEC

DEFAULT_TIMEOUT = 25.0


@dataclass
class FetchResult:
    url: str
    status_code: int
    text: str
    etag: str | None
    skipped: bool = False
    reason: str | None = None
    failed: bool = False


class PoliteFetcher:
    def __init__(
        self,
        *,
        base_delay: float = HOST_BASE_DELAY_SEC,
        jitter: float = HOST_JITTER_SEC,
        timeout: float = DEFAULT_TIMEOUT,
    ) -> None:
        self.base_delay = max(base_delay, 60.0)
        self.jitter = max(jitter, 0.0)
        self.timeout = timeout
        self._locks: dict[str, threading.Lock] = {}
        self._last_hit: dict[str, float] = {}
        self._global = threading.Lock()

    def _host(self, url: str) -> str:
        return (urlparse(url).hostname or "unknown").lower()

    def _lock_for(self, host: str) -> threading.Lock:
        with self._global:
            if host not in self._locks:
                self._locks[host] = threading.Lock()
            return self._locks[host]

    def _wait_host(self, host: str) -> None:
        last = self._last_hit.get(host, 0.0)
        need = self.base_delay + random.uniform(0, self.jitter)
        elapsed = time.monotonic() - last
        if elapsed < need:
            time.sleep(need - elapsed)

    def fetch(self, url: str, *, etag: str | None = None) -> FetchResult:
        host = self._host(url)
        lock = self._lock_for(host)
        with lock:
            if not can_fetch(url):
                return FetchResult(
                    url=url,
                    status_code=0,
                    text="",
                    etag=None,
                    skipped=True,
                    failed=True,
                    reason="robots_disallow",
                )
            self._wait_host(host)
            headers = polite_headers(etag)
            try:
                with httpx.Client(
                    timeout=self.timeout, follow_redirects=True
                ) as client:
                    res = client.get(url, headers=headers)
            except Exception as exc:  # noqa: BLE001
                self._last_hit[host] = time.monotonic()
                return FetchResult(
                    url=url,
                    status_code=0,
                    text="",
                    etag=None,
                    skipped=True,
                    failed=True,
                    reason=str(exc)[:240],
                )
            self._last_hit[host] = time.monotonic()
            failed = res.status_code >= 400 and res.status_code != 404
            return FetchResult(
                url=str(res.url),
                status_code=res.status_code,
                text=res.text[:250_000] if res.status_code not in (304,) else "",
                etag=res.headers.get("ETag"),
                skipped=False,
                failed=failed,
                reason=None if not failed else f"http_{res.status_code}",
            )
