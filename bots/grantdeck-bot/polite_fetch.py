"""Host-aware polite HTTP fetch for GrantDeck crawlers.

Applies to J-Grants and every other official host:

1. Legal ceiling: never exceed 10 requests/second (J-Grants published limit).
2. Corpus pace: ≥60s between any official requests + ≥60s same-host + jitter.
3. One in-flight request per host; robots.txt cached + rate-gated.
"""

from __future__ import annotations

import random
import threading
import time
from dataclasses import dataclass
from urllib.parse import urlparse

import httpx

from compliance import can_fetch, polite_headers
from crawl_policy import (
    EFFECTIVE_GLOBAL_INTERVAL_SEC,
    EFFECTIVE_HOST_DELAY_SEC,
    HOST_JITTER_SEC,
    MIN_ANY_REQUEST_INTERVAL_SEC,
    policy_summary,
)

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
    """Process-wide rate gate for all official-site HTTP used by bots."""

    _shared_global_lock = threading.Lock()
    _shared_last_any: float = 0.0

    def __init__(
        self,
        *,
        base_delay: float | None = None,
        jitter: float | None = None,
        timeout: float = DEFAULT_TIMEOUT,
        global_min_interval: float | None = None,
    ) -> None:
        self.base_delay = max(
            float(base_delay if base_delay is not None else EFFECTIVE_HOST_DELAY_SEC),
            MIN_ANY_REQUEST_INTERVAL_SEC,
        )
        self.jitter = max(
            float(jitter if jitter is not None else HOST_JITTER_SEC),
            0.0,
        )
        # Corpus default: ≥60s between ANY official calls (all hosts).
        # Still never faster than the ≤10/s legal floor.
        self.global_min_interval = max(
            float(
                global_min_interval
                if global_min_interval is not None
                else EFFECTIVE_GLOBAL_INTERVAL_SEC
            ),
            MIN_ANY_REQUEST_INTERVAL_SEC,
        )
        self.timeout = timeout
        self._locks: dict[str, threading.Lock] = {}
        self._last_hit: dict[str, float] = {}
        self._hosts_lock = threading.Lock()
        print(f"[polite_fetch] policy: {policy_summary()}")

    def _host(self, url: str) -> str:
        return (urlparse(url).hostname or "unknown").lower()

    def _lock_for(self, host: str) -> threading.Lock:
        with self._hosts_lock:
            if host not in self._locks:
                self._locks[host] = threading.Lock()
            return self._locks[host]

    def _wait_global(self) -> None:
        """Space all official traffic (J-Grants ceiling + 30-day corpus pace)."""
        with PoliteFetcher._shared_global_lock:
            last = PoliteFetcher._shared_last_any
            need = self.global_min_interval
            elapsed = time.monotonic() - last
            if last > 0 and elapsed < need:
                time.sleep(need - elapsed)
            PoliteFetcher._shared_last_any = time.monotonic()

    def _wait_host(self, host: str) -> None:
        last = self._last_hit.get(host, 0.0)
        need = self.base_delay + random.uniform(0, self.jitter)
        elapsed = time.monotonic() - last
        if last > 0 and elapsed < need:
            time.sleep(need - elapsed)

    def _gate_before_outbound(self, host: str) -> None:
        # Long same-host gap, then global corpus spacing, then mark the slot.
        self._wait_host(host)
        self._wait_global()
        self._last_hit[host] = time.monotonic()

    def fetch(self, url: str, *, etag: str | None = None) -> FetchResult:
        host = self._host(url)
        lock = self._lock_for(host)
        with lock:
            if not can_fetch(url, wait_fn=lambda: self._gate_before_outbound(host)):
                return FetchResult(
                    url=url,
                    status_code=0,
                    text="",
                    etag=None,
                    skipped=True,
                    failed=True,
                    reason="robots_disallow",
                )
            # Page GET also consumes the rate budget (robots may have just used it).
            self._gate_before_outbound(host)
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
