"""Collect Japan job postings from public ATS boards at a low, steady rate."""

from __future__ import annotations

import argparse
import json
import sys
import time
from datetime import timedelta
from pathlib import Path
from typing import Any

import httpx

import ats
import jsonld
import jsonld_crawl
import policy
from fetcher import BudgetExhausted, JobsFetcher, Response
from store import MemoryStore, SupabaseStore
from summarizer import NullSummarizer, Summarizer, attach_summaries

HERE = Path(__file__).resolve().parent
SAMPLE_SOURCES = HERE / "sample_sources.json"
FIXTURES = HERE / "tests" / "fixtures.json"

THROTTLE_REASONS = {"http_429", "http_503", "robots_unavailable:429", "robots_unavailable:503"}
BLOCK_REASONS = {
    "robots_disallow", "blocked_portal", "invalid_url", "invalid_board_token",
    "http_401", "http_403", "http_404", "http_410",
    "robots_unavailable:401", "robots_unavailable:403",
}


def source_url(source: dict[str, Any]) -> str:
    if source["source_type"] == "json_ld":
        return jsonld.validate_target(source["target_identifier"])
    return ats.board_url(source["source_type"], source["target_identifier"])


def load_sample_sources(path: Path = SAMPLE_SOURCES) -> list[dict[str, Any]]:
    sources = json.loads(path.read_text(encoding="utf-8"))
    for src in sources:
        source_url(src)
        src.setdefault("assume_japan", False)
    return sources


def _failure_reason(res: Response) -> str | None:
    if res.reason:
        return res.reason
    if res.status in (200, 304):
        return None
    return f"http_{res.status}"


def crawl_source(
    store: Any,
    fetcher: JobsFetcher,
    source: dict[str, Any],
    summarizer: Summarizer | None = None,
    summary_budget: list[int] | None = None,
) -> bool:
    """Crawl one source. Returns False when the whole run should stop."""
    started = time.monotonic()
    before = fetcher.requests_made
    now = policy.utc_now()
    sid = source["id"]
    scheduled = source["next_crawl_at"]
    entry: dict[str, Any] = {
        "source_id": sid, "status": "success", "jobs_found": 0,
        "jobs_upserted": 0, "jobs_deactivated": 0, "error_message": None,
    }

    def finish() -> None:
        entry["request_count"] = fetcher.requests_made - before
        entry["duration_ms"] = int((time.monotonic() - started) * 1000)
        entry["executed_at"] = policy.utc_now().isoformat()
        store.log(entry)
        print(f"[jobs] {source['source_type']}:{source['target_identifier']} "
              f"{entry['status']} found={entry['jobs_found']} "
              f"upserted={entry['jobs_upserted']} off={entry['jobs_deactivated']}"
              + (f" ({entry['error_message']})" if entry["error_message"] else ""))

    if policy.failures_today(source.get("fail_window_start"), source.get("fail_count_day"), now) \
            >= policy.MAX_FAILURES_PER_DAY:
        nxt = policy.start_of_utc_day(now) + timedelta(days=1, minutes=30)
        store.update_source(sid, {"next_crawl_at": nxt.isoformat(), "updated_at": now.isoformat()})
        entry.update(status="skipped", error_message="failure_budget_exhausted")
        finish()
        return True

    # Claim for a full interval so a crash cannot cause an early re-fetch.
    lease = policy.next_success_at(source.get("crawl_interval_hours"), now)
    if not store.claim_source(sid, scheduled, lease):
        return True

    res: Response | None = None
    rows: list[dict[str, Any]] = []
    items: list[dict[str, Any]] = []
    try:
        url = ats.board_url(source["source_type"], source["target_identifier"])
        res = fetcher.fetch(url, etag=source.get("etag"), last_modified=source.get("last_modified"))
        reason = _failure_reason(res)
        if not reason and res.status == 200:
            items = ats.decode_payload(source["source_type"], res.body)
            rows = ats.normalize_board(source, items)
    except BudgetExhausted:
        store.update_source(sid, {"next_crawl_at": scheduled})
        entry.update(status="skipped", error_message="daily_budget_exhausted")
        finish()
        return False
    except ValueError as exc:
        reason = str(exc)[:200]

    now = policy.utc_now()
    stamp = now.isoformat()

    if reason:
        patch: dict[str, Any] = {"last_crawled_at": stamp, "updated_at": stamp}
        if reason in BLOCK_REASONS:
            patch.update(next_crawl_at=policy.blocked_until(now).isoformat(), paused_reason=reason)
        else:
            nxt, window, count = policy.next_failure_at(
                source.get("fail_window_start"), source.get("fail_count_day"), now,
                res.retry_after_sec if res else None,
            )
            patch.update(next_crawl_at=nxt.isoformat(), fail_window_start=window.isoformat(),
                         fail_count_day=count)
        store.update_source(sid, patch)
        entry.update(status="failed", error_message=reason)
        finish()
        return reason not in THROTTLE_REASONS

    assert res is not None
    etag, last_modified = res.etag, res.last_modified
    if res.status == 304:
        store.touch(sid, now)
        entry["status"] = "not_modified"
        etag = etag or source.get("etag")
        last_modified = last_modified or source.get("last_modified")
    else:
        existing = store.active_jobs(sid)
        known = {j["canonical_url"]: j.get("content_hash") for j in existing}
        changed = [r for r in rows if known.get(r["canonical_url"]) != r["content_hash"]]
        if summary_budget is not None and changed:
            limit = summary_budget[0]
            attach_summaries(changed, summarizer, limit)
            summary_budget[0] = max(limit - len(changed), 0)
        for row in changed:
            row.update(last_seen_at=stamp, updated_at=stamp)
        entry["jobs_found"] = len(rows)
        entry["jobs_upserted"] = store.upsert_jobs(changed) if changed else 0

        # An empty or unrecognizable board is suspicious: keep existing jobs.
        recognizable = any(
            item.get("id") not in (None, "")
            and (item.get("absolute_url") or item.get("hostedUrl") or item.get("applyUrl"))
            for item in items
        )
        if recognizable:
            seen = {r["canonical_url"] for r in rows}
            gone = [url for url in known if url not in seen]
            entry["jobs_deactivated"] = store.deactivate(sid, gone, now) if gone else 0
            store.touch(sid, now)
        elif existing:
            entry["error_message"] = "empty_board_kept_existing"
            etag = last_modified = None

    store.update_source(sid, {
        "last_crawled_at": stamp,
        "next_crawl_at": policy.next_success_at(source.get("crawl_interval_hours"), now).isoformat(),
        "etag": etag,
        "last_modified": last_modified,
        "fail_count_day": 0,
        "fail_window_start": None,
        "paused_reason": None,
        "updated_at": stamp,
    })
    finish()
    return True


def crawl_jsonld_source(
    store: Any,
    fetcher: JobsFetcher,
    source: dict[str, Any],
    summarizer: Summarizer | None = None,
    summary_budget: list[int] | None = None,
) -> bool:
    started = time.monotonic()
    before = fetcher.requests_made
    now = policy.utc_now()
    sid = source["id"]
    scheduled = source["next_crawl_at"]
    entry: dict[str, Any] = {
        "source_id": sid, "status": "success", "jobs_found": 0,
        "jobs_upserted": 0, "jobs_deactivated": 0, "error_message": None,
    }

    def finish() -> None:
        entry["request_count"] = fetcher.requests_made - before
        entry["duration_ms"] = int((time.monotonic() - started) * 1000)
        entry["executed_at"] = policy.utc_now().isoformat()
        store.log(entry)
        print(f"[jobs] json_ld:{source['target_identifier']} {entry['status']} "
              f"found={entry['jobs_found']} upserted={entry['jobs_upserted']} "
              f"off={entry['jobs_deactivated']}"
              + (f" ({entry['error_message']})" if entry["error_message"] else ""))

    if policy.failures_today(source.get("fail_window_start"), source.get("fail_count_day"), now) \
            >= policy.MAX_FAILURES_PER_DAY:
        nxt = policy.start_of_utc_day(now) + timedelta(days=1, minutes=30)
        store.update_source(sid, {"next_crawl_at": nxt.isoformat(), "updated_at": now.isoformat()})
        entry.update(status="skipped", error_message="failure_budget_exhausted")
        finish()
        return True

    lease = policy.next_success_at(source.get("crawl_interval_hours"), now)
    if not store.claim_source(sid, scheduled, lease):
        return True

    try:
        out = jsonld_crawl.crawl(source, fetcher, now)
    except BudgetExhausted:
        store.update_source(sid, {"next_crawl_at": scheduled})
        entry.update(status="skipped", error_message="daily_budget_exhausted")
        finish()
        return False

    now = policy.utc_now()
    stamp = now.isoformat()
    known = {j["canonical_url"]: j.get("content_hash") for j in store.active_jobs(sid)}
    rows = list({r["canonical_url"]: r for r in out.rows}.values())
    changed = [r for r in rows if known.get(r["canonical_url"]) != r["content_hash"]]
    if summary_budget is not None and changed:
        limit = summary_budget[0]
        attach_summaries(changed, summarizer, limit)
        summary_budget[0] = max(limit - len(changed), 0)
    for row in changed:
        row.update(last_seen_at=stamp, updated_at=stamp)
    entry["jobs_found"] = len(rows)
    entry["jobs_upserted"] = store.upsert_jobs(changed) if changed else 0
    live = {r["canonical_url"] for r in rows}
    gone = sorted({c for c in out.gone if c in known and c not in live})
    entry["jobs_deactivated"] = store.deactivate(sid, gone, now) if gone else 0

    patch: dict[str, Any] = {"crawl_cursor": out.cursor, "last_crawled_at": stamp,
                             "updated_at": stamp}
    if out.failure:
        if out.failure in BLOCK_REASONS or out.failure == "invalid_url_pattern":
            patch.update(next_crawl_at=policy.blocked_until(now).isoformat(),
                         paused_reason=out.failure)
        else:
            nxt, window, count = policy.next_failure_at(
                source.get("fail_window_start"), source.get("fail_count_day"), now,
                out.retry_after_sec,
            )
            patch.update(next_crawl_at=nxt.isoformat(), fail_window_start=window.isoformat(),
                         fail_count_day=count)
        entry.update(status="failed", error_message=out.failure)
    else:
        patch.update(
            next_crawl_at=policy.next_success_at(source.get("crawl_interval_hours"), now).isoformat(),
            fail_count_day=0, fail_window_start=None, paused_reason=None,
        )
        entry["error_message"] = out.note
    store.update_source(sid, patch)
    finish()
    return out.failure not in THROTTLE_REASONS


def run(store: Any, fetcher: JobsFetcher | None = None,
        summarizer: Summarizer | None = None,
        source_types: tuple[str, ...] = tuple(policy.ATS_HOSTS)) -> int:
    now = policy.utc_now()
    store.expire(now)
    logs = store.recent_logs(now - timedelta(hours=24))
    used = sum(int(e.get("request_count") or 0) for e in logs)
    budget = policy.MAX_REQUESTS_PER_DAY - used
    if budget < 2:
        print("[jobs] rolling 24h request budget used; skipping")
        return 0

    # A throttling response cools down every source, across runs.
    for e in logs:
        at = policy.parse_ts(e.get("executed_at"))
        if e.get("error_message") in THROTTLE_REASONS and at and \
                now - at < timedelta(hours=policy.MIN_FAILURE_GAP_HOURS * 2):
            print("[jobs] cooling down after a throttling response; skipping")
            return 0

    sources = store.due_sources(now, policy.MAX_SOURCES_PER_RUN, source_types)
    if not sources:
        print("[jobs] no due sources")
        store.cleanup(now)
        return 0

    owned = fetcher is None
    if fetcher is None:
        last = max((policy.parse_ts(e["executed_at"]) for e in logs
                    if e.get("request_count")), default=None)
        wait = 0.0
        if last:
            gap = policy.MIN_REQUEST_GAP_SEC + policy.JITTER_MAX_SEC
            wait = max(gap - (now - last).total_seconds(), 0.0)
        fetcher = JobsFetcher(budget=budget, initial_wait_sec=wait)

    summary_budget = [policy.MAX_SUMMARIES_PER_RUN]
    try:
        for source in sources:
            is_jsonld = source["source_type"] == "json_ld"
            try:
                needed = fetcher.requests_needed(source_url(source)) + (1 if is_jsonld else 0)
            except ValueError:
                needed = 0
            if fetcher.remaining < needed:
                break
            before = fetcher.requests_made
            crawler = crawl_jsonld_source if is_jsonld else crawl_source
            try:
                if not crawler(store, fetcher, source, summarizer or NullSummarizer(),
                               summary_budget):
                    break
            except Exception as exc:  # noqa: BLE001 - keep the budget ledger accurate
                store.log({
                    "source_id": source["id"], "status": "failed",
                    "request_count": fetcher.requests_made - before,
                    "error_message": f"internal:{type(exc).__name__}",
                    "executed_at": policy.utc_now().isoformat(),
                })
                print(f"[jobs] internal error: {type(exc).__name__}")
                return 1
    finally:
        if owned:
            fetcher.close()
    store.cleanup(policy.utc_now())
    return 0


def fixture_fetcher() -> JobsFetcher:
    """Serve bundled fixture payloads; makes no network requests."""
    data = json.loads(FIXTURES.read_text(encoding="utf-8"))

    def handler(req: httpx.Request) -> httpx.Response:
        if req.url.path == "/robots.txt":
            return httpx.Response(404)
        kind = "greenhouse" if req.url.host == policy.ATS_HOSTS["greenhouse"] else "lever"
        return httpx.Response(200, json=data[kind])

    return JobsFetcher(transport=httpx.MockTransport(handler), sleep=lambda _s: None)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Low-rate Japan jobs ATS collector")
    parser.add_argument("--dry-run", action="store_true",
                        help="Run offline against bundled fixtures and keep results in memory")
    parser.add_argument("--live-sample", action="store_true",
                        help="Fetch one real sample board (rate-limited) and keep results in memory")
    parser.add_argument("--seed", action="store_true", help="Insert sample sources if missing")
    args = parser.parse_args(argv)
    print(f"[jobs] policy: {policy.policy_summary()}")

    if args.dry_run or args.live_sample:
        mem = MemoryStore()
        samples = load_sample_sources()
        if args.live_sample:
            mem.seed_sources(samples[:1], policy.utc_now())
            code = run(mem)
        else:
            mem.seed_sources(samples[:2], policy.utc_now())
            fetcher = fixture_fetcher()
            try:
                code = run(mem, fetcher)
            finally:
                fetcher.close()
        for job in list(mem.jobs.values())[:10]:
            print(f"  - {job['title']} | {job['prefecture']} | {job['apply_url']}")
        return code

    store = SupabaseStore.from_env()
    if store is None:
        print("[jobs] missing Supabase env; skipping")
        return 0
    if args.seed:
        store.seed_sources(load_sample_sources(), policy.utc_now())
    return run(store)


if __name__ == "__main__":
    sys.exit(main())
