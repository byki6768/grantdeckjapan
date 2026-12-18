"""Staggered, polite listing ingest for GrantDeck Kanto sources.

Hourly runners claim a tiny due set so collection spreads across 24h.
Failures retry ≤6 times/UTC day with ≥1h gaps (crawl_policy).
"""

from __future__ import annotations

import re
import time
from html import unescape
from urllib.parse import urljoin, urlparse

from supabase import create_client

from crawl_policy import (
    MAX_FAIL_RETRIES_PER_DAY,
    MAX_NEW_GRANTS_PER_SOURCE,
    MAX_PAGES_PER_SOURCE,
    MAX_SOURCES_PER_RUN,
    reset_fail_window_if_needed,
    schedule_after_failure,
    schedule_after_success,
    utc_now,
)
from deduplicator import source_url_hash, title_key
from crawl_policy import policy_summary
from polite_fetch import PoliteFetcher
from supabase_env import missing_supabase_message, supabase_credentials

TITLE_HINTS = (
    "補助",
    "助成",
    "支援",
    "公募",
    "募集",
    "創業",
    "投資",
    "雇用",
    "人材",
    "中小企業",
    "補助金",
    "助成金",
)

LINK_RE = re.compile(
    r'<a[^>]+href=["\']([^"\']+)["\'][^>]*>(.*?)</a>',
    re.IGNORECASE | re.DOTALL,
)
TAG_RE = re.compile(r"<[^>]+>")


def strip_html(value: str) -> str:
    text = TAG_RE.sub(" ", unescape(value or ""))
    return re.sub(r"\s+", " ", text).strip()


def same_host(base: str, candidate: str) -> bool:
    return (urlparse(base).hostname or "").lower() == (
        urlparse(candidate).hostname or ""
    ).lower()


def extract_candidate_links(listing_url: str, html: str) -> list[tuple[str, str]]:
    found: list[tuple[str, str]] = []
    seen: set[str] = set()
    for href, inner in LINK_RE.findall(html):
        title = strip_html(inner)
        if len(title) < 6 or len(title) > 120:
            continue
        if not any(hint in title for hint in TITLE_HINTS):
            continue
        absolute = urljoin(listing_url, href)
        if absolute.startswith("javascript:") or absolute.startswith("mailto:"):
            continue
        if not same_host(listing_url, absolute):
            continue
        key = source_url_hash(absolute)
        if key in seen:
            continue
        seen.add(key)
        found.append((absolute, title))
        if len(found) >= MAX_PAGES_PER_SOURCE:
            break
    return found


def guess_category(title: str, topics: list[str]) -> str:
    if "投資" in title or "誘致" in title or "investment" in topics:
        return "investment"
    if any(
        w in title
        for w in (
            "求人",
            "採用",
            "アルバイト",
            "インターン",
            "公務員",
            "説明会",
            "就職フェア",
            "転職フェア",
            "合同企業",
        )
    ):
        return "jobs"
    if "雇用" in title or "人材" in title or "hiring" in topics:
        return "employment"
    if "コンテスト" in title or "ピッチ" in title or "contest" in topics:
        return "contest"
    if "創業" in title or "スタートアップ" in title:
        return "startup"
    if "IT" in title or "DX" in title:
        return "it_dx"
    return "tokyo_local" if topics else "business"


def guess_topics(title: str, defaults: list[str]) -> list[str]:
    topics = set(defaults or [])
    if any(w in title for w in ("補助", "助成", "支援")):
        topics.add("support")
        topics.add("subsidy")
    if any(w in title for w in ("投資", "誘致", "立地")):
        topics.add("investment")
    if any(w in title for w in ("雇用", "人材", "採用")):
        topics.add("hiring")
    if any(w in title for w in ("経営", "事業", "中小企業", "創業")):
        topics.add("business")
    allowed = {"support", "investment", "hiring", "business", "subsidy", "contest"}
    return sorted(t for t in topics if t in allowed) or ["support", "business"]


def main() -> int:
    creds = supabase_credentials()
    if not creds:
        print(missing_supabase_message("listing_ingest"))
        return 0

    url, key = creds
    sb = create_client(url, key)
    now = utc_now()
    due = (
        sb.table("crawl_sources")
        .select(
            "id,source_key,name,target_url,crawl_interval_hours,prefecture_code,"
            "tokyo_area_code,default_topic_keys,host,priority,"
            "fail_count_day,fail_window_start"
        )
        .contains("target_apps", ["grantdeck"])
        .eq("is_active", True)
        .lte("next_crawl_at", now.isoformat())
        .order("priority", desc=False)
        .limit(MAX_SOURCES_PER_RUN)
        .execute()
        .data
        or []
    )

    if not due:
        print("[listing_ingest] no due sources")
        return 0

    print(f"[listing_ingest] {policy_summary()}")
    fetcher = PoliteFetcher()
    started = time.time()
    fetched = 0
    inserted = 0
    merged = 0
    errors: list[str] = []

    for source in due:
        listing_url = source["target_url"]
        interval_h = int(source.get("crawl_interval_hours") or 36)
        defaults = source.get("default_topic_keys") or ["support", "business"]

        # Skip fetch if today's fail budget is already spent (≤6 / UTC day).
        window, fail_count = reset_fail_window_if_needed(
            source.get("fail_window_start"),
            source.get("fail_count_day"),
            now=now,
        )
        if fail_count >= MAX_FAIL_RETRIES_PER_DAY:
            nxt, window, fail_count, _ = schedule_after_failure(
                window.isoformat(),
                fail_count,
                now=now,
            )
            sb.table("crawl_sources").update(
                {
                    "next_crawl_at": nxt.isoformat(),
                    "fail_window_start": window.isoformat(),
                    "fail_count_day": fail_count,
                    "updated_at": now.isoformat(),
                }
            ).eq("id", source["id"]).execute()
            print(
                f"[listing_ingest] skip {source['source_key']} — "
                f"fail budget exhausted until {nxt.isoformat()}"
            )
            continue

        result = fetcher.fetch(listing_url)
        fetched += 1

        # Permanent robots blocks are policy, not transient failures — defer gently
        # without burning the ≤6/day retry budget.
        if result.reason == "robots_disallow":
            errors.append(f"{source['source_key']}:robots_disallow")
            nxt = schedule_after_success(interval_h, now=now)
            sb.table("crawl_sources").update(
                {
                    "next_crawl_at": nxt.isoformat(),
                    "updated_at": now.isoformat(),
                }
            ).eq("id", source["id"]).execute()
            print(
                f"[listing_ingest] robots disallow {source['source_key']} — "
                f"deferred to {nxt.isoformat()} (no fail budget used)"
            )
            continue

        if result.failed or result.skipped or result.status_code >= 400:
            errors.append(
                f"{source['source_key']}:{result.reason or result.status_code}"
            )
            nxt, window, fail_count, allowed = schedule_after_failure(
                source.get("fail_window_start"),
                source.get("fail_count_day"),
                now=now,
            )
            sb.table("crawl_sources").update(
                {
                    "next_crawl_at": nxt.isoformat(),
                    "fail_window_start": window.isoformat(),
                    "fail_count_day": fail_count,
                    "updated_at": now.isoformat(),
                }
            ).eq("id", source["id"]).execute()
            if not allowed:
                print(
                    f"[listing_ingest] daily fail budget exhausted for "
                    f"{source['source_key']} — deferred to {nxt.isoformat()}"
                )
            continue

        links = extract_candidate_links(listing_url, result.text)
        # Always register the listing hub itself as a soft "menu" record.
        hub_title = source.get("name") or source["source_key"]
        candidates = [(listing_url, hub_title)] + links

        new_for_source = 0
        for page_url, title in candidates:
            if new_for_source >= MAX_NEW_GRANTS_PER_SOURCE:
                break
            page = (
                result
                if page_url == listing_url
                else fetcher.fetch(page_url)
            )
            if page_url != listing_url:
                fetched += 1
            if page.skipped or page.status_code in (0, 304) or page.status_code >= 400:
                continue

            topics = guess_topics(title, defaults)
            category = guess_category(title, topics)
            body_snip = strip_html(page.text)[:500]
            eligibility = ""
            deadline_q = ""
            if "資格" in body_snip or "対象" in body_snip:
                eligibility = f"「{body_snip[:120]}」"
            if "締切" in body_snip or "募集期間" in body_snip:
                deadline_q = f"「{body_snip[:120]}」"

            row = {
                "source_id": source["id"],
                "source_url": page_url,
                "source_url_hash": source_url_hash(page_url),
                "external_id": f"{source['source_key']}:{title_key(title)[:48]}",
                "title_ja": title[:180],
                "title_en": title[:180],
                "title_ko": title[:180],
                "summary_ja": body_snip[:280] or f"{source['name']} 公式案内",
                "summary_en": f"Official notice from {source['name']}",
                "summary_ko": f"{source['name']} 공식 안내",
                "agency_name_ja": source["name"],
                "agency_name_en": source["name"],
                "agency_name_ko": source["name"],
                "grant_kind": "subsidy",
                "category_key": category,
                "foreigner_eligible": "外国" in title or "JETRO" in title,
                "nationwide": source.get("prefecture_code") is None,
                "prefecture_code": source.get("prefecture_code"),
                "tokyo_area_code": source.get("tokyo_area_code"),
                "topic_keys": topics,
                "status": "open",
                "eligibility_quote_ja": eligibility
                or "「公式ページの対象要件を確認してください」",
                "deadline_quote_ja": deadline_q
                or "「公式ページの募集期間を確認してください」",
                "official_portal_url": listing_url,
                "last_checked_at": now.isoformat(),
                "collected_at": now.isoformat(),
                "updated_at": now.isoformat(),
                "etag": page.etag,
                "metadata": {
                    "ingest": "listing_ingest",
                    "source_key": source["source_key"],
                },
            }

            existing = (
                sb.table("grants")
                .select("id")
                .eq("source_url_hash", row["source_url_hash"])
                .limit(1)
                .execute()
                .data
                or []
            )
            sb.table("grants").upsert(row, on_conflict="source_url_hash").execute()
            if existing:
                merged += 1
            else:
                inserted += 1
                new_for_source += 1

        success_at = schedule_after_success(interval_h, now=now)
        sb.table("crawl_sources").update(
            {
                "next_crawl_at": success_at.isoformat(),
                "last_success_at": now.isoformat(),
                "fail_count_day": 0,
                "fail_window_start": now.isoformat(),
                "updated_at": now.isoformat(),
                "host": (urlparse(listing_url).hostname or "").lower(),
            }
        ).eq("id", source["id"]).execute()

    sb.table("crawl_logs").insert(
        {
            "target_app": "grantdeck",
            "status": "SUCCESS" if not errors else "PARTIAL",
            "started_at": now.isoformat(),
            "finished_at": utc_now().isoformat(),
            "fetched_count": fetched,
            "inserted_count": inserted,
            "merged_count": merged,
            "duration_ms": int((time.time() - started) * 1000),
            "error_message": "; ".join(errors)[:400] if errors else None,
        }
    ).execute()

    print(
        f"[listing_ingest] sources={len(due)} fetched={fetched} "
        f"inserted={inserted} merged={merged}"
    )
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:  # noqa: BLE001 — never crash the hourly Action
        print(f"[listing_ingest] fatal: {exc}")
        raise SystemExit(0) from exc
