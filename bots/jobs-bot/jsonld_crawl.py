"""Cursor-based JSON-LD crawl: a few pages per visit, rotating over many days."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Any

import jsonld
import normalize as nz
import policy
from fetcher import BudgetExhausted, JobsFetcher, Response

ACCEPT = "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.5"


@dataclass
class Outcome:
    cursor: dict[str, Any]
    rows: list[dict[str, Any]] = field(default_factory=list)
    gone: list[str] = field(default_factory=list)
    failure: str | None = None
    retry_after_sec: float | None = None
    note: str | None = None


def _older_than(value: str | None, days: int, now: datetime) -> bool:
    at = policy.parse_ts(value)
    return at is None or now - at >= timedelta(days=days)


def _fetch(fetcher: JobsFetcher, url: str, state: dict[str, Any] | None = None) -> Response:
    state = state or {}
    return fetcher.fetch(url, accept=ACCEPT, etag=state.get("etag"),
                         last_modified=state.get("last_modified"),
                         max_bytes=policy.JSONLD_MAX_PAGE_BYTES)


def _reason(res: Response) -> str | None:
    if res.reason:
        return res.reason
    return None if res.status in (200, 304) else f"http_{res.status}"


def _remember(pages: dict[str, dict[str, Any]], urls: list[str]) -> None:
    known = {nz.canonical_url(u) for u in pages}
    for url in urls:
        if len(pages) >= policy.JSONLD_MAX_QUEUE:
            return
        key = nz.canonical_url(url)
        if key not in known:
            known.add(key)
            pages[url] = {}


def _collect(source: dict[str, Any], url: str, postings: list[dict[str, Any]],
             now: datetime, out: Outcome) -> list[str]:
    live: list[str] = []
    for i, posting in enumerate(postings):
        try:
            row = jsonld.normalize_posting(source, url, posting, now, i)
        except (AttributeError, TypeError, ValueError):
            continue
        if row is None:
            continue
        if row["is_active"]:
            out.rows.append(row)
            live.append(row["canonical_url"])
        else:
            out.gone.append(row["canonical_url"])
    return live


def _discover(source: dict[str, Any], fetcher: JobsFetcher, target: str, url: str,
              now: datetime, out: Outcome) -> None:
    cursor = out.cursor
    pages: dict[str, dict[str, Any]] = cursor["pages"]
    pattern = cursor.get("url_pattern")
    res = _fetch(fetcher, url)
    reason = _reason(res)
    if reason or res.status != 200:
        out.failure, out.retry_after_sec = reason or f"http_{res.status}", res.retry_after_sec
        return

    pending: list[str] = cursor.get("pending_discovery") or []
    if jsonld.is_sitemap(url):
        locs, children = jsonld.parse_sitemap(res.body)
        found = jsonld.sitemap_job_urls(target, locs, pattern)
        pending += [c for c in jsonld.child_sitemaps(target, children) if c not in pending]
    else:
        page = jsonld.parse_page(jsonld.decode_body(res.body))
        postings = jsonld.job_postings(page)
        if postings:
            _collect(source, url, postings, now, out)
        found = jsonld.listing_job_urls(url, page, pattern)
        nxt = jsonld.next_listing_url(url, page)
        if nxt and found and len(pages) < policy.JSONLD_MAX_QUEUE:
            pending.append(nxt)
        if not found and postings:
            cursor["pending_discovery"] = pending
            return

    if not found and not pending and not pages:
        out.failure = "no_job_links"
        return
    _remember(pages, found)
    cursor["pending_discovery"] = pending


def _next_pages(pages: dict[str, dict[str, Any]], now: datetime) -> list[str]:
    fresh = [u for u, s in pages.items() if not s.get("checked")]
    stale = sorted(
        (u for u, s in pages.items()
         if s.get("checked") and _older_than(s["checked"], policy.JSONLD_REVISIT_DAYS, now)),
        key=lambda u: pages[u]["checked"],
    )
    return (fresh + stale)[: policy.MAX_JSONLD_PAGES_PER_SOURCE]


def crawl(source: dict[str, Any], fetcher: JobsFetcher, now: datetime) -> Outcome:
    cursor = dict(source.get("crawl_cursor") or {})
    cursor["pages"] = {u: dict(s) for u, s in (cursor.get("pages") or {}).items()}
    out = Outcome(cursor)
    try:
        target = jsonld.validate_target(source["target_identifier"])
    except ValueError as exc:
        out.failure = str(exc)
        return out

    pages: dict[str, dict[str, Any]] = cursor["pages"]
    try:
        pending = cursor.get("pending_discovery") or []
        if _older_than(cursor.get("discovered_at"), policy.JSONLD_DISCOVERY_INTERVAL_DAYS, now):
            cursor["pending_discovery"] = []
            _discover(source, fetcher, target, target, now, out)
            if out.failure:
                return out
            cursor["discovered_at"] = now.isoformat()
        elif pending and fetcher.remaining > 1:
            url = pending.pop(0)
            cursor["pending_discovery"] = pending
            _discover(source, fetcher, target, url, now, out)
            if out.failure:
                return out

        for url in _next_pages(pages, now):
            if fetcher.remaining < 1:
                break
            state = pages[url]
            res = _fetch(fetcher, url, state)
            reason = _reason(res)
            stamp = policy.utc_now().isoformat()
            if reason in ("http_404", "http_410"):
                out.gone += state.get("jobs") or [nz.canonical_url(url)]
                del pages[url]
                continue
            if reason and (reason.startswith("http_3") or reason == "response_too_large"):
                # Moved or oversized pages are skipped until the next revisit.
                state["checked"] = stamp
                out.note = reason
                continue
            if reason:
                # Move past a broken page so it cannot stall the rotation.
                if reason not in ("http_429", "http_503"):
                    state["checked"] = stamp
                out.failure, out.retry_after_sec = reason, res.retry_after_sec
                return out
            state["checked"] = stamp
            if res.status == 304:
                continue
            state["etag"], state["last_modified"] = res.etag, res.last_modified
            postings = jsonld.job_postings(jsonld.parse_page(jsonld.decode_body(res.body)))
            if postings:
                previous = state.get("jobs") or []
                state["jobs"] = _collect(source, url, postings, now, out)
                out.gone += [c for c in previous if c not in state["jobs"]]
    except BudgetExhausted:
        if fetcher.requests_made == 0:
            raise
    except ValueError as exc:
        out.failure = str(exc)[:200]
    return out
