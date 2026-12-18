"""Daily gentle ETag / keyword poller for grant status changes.

All official URLs go through PoliteFetcher (≤10/s ceiling + ≥60s same-host).
"""

from __future__ import annotations

import time
from datetime import datetime, timezone

from supabase import create_client

from crawl_policy import MAX_STATUS_GRANTS_PER_RUN, policy_summary
from polite_fetch import PoliteFetcher
from supabase_env import missing_supabase_message, supabase_credentials

CLOSED_KEYWORDS = ("公募終了", "受付終了", "募集終了", "申請受付は終了")
BUDGET_KEYWORDS = ("予算上限", "予算の上限", "予算に達した", "受付を終了する場合があります")


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def detect_status(body: str) -> tuple[str | None, list[str]]:
    hits: list[str] = []
    for word in BUDGET_KEYWORDS:
        if word in body:
            hits.append(word)
    if hits:
        return "budget_exhausted", hits
    for word in CLOSED_KEYWORDS:
        if word in body:
            hits.append(word)
    if hits:
        return "closed", hits
    return None, []


def main() -> int:
    creds = supabase_credentials()
    if not creds:
        print(missing_supabase_message("status_poller"))
        return 0

    url, key = creds
    sb = create_client(url, key)
    grants = (
        sb.table("grants")
        .select("id,source_url,status,etag,official_portal_url")
        .in_("status", ["open", "upcoming"])
        .order("last_checked_at", desc=False)
        .limit(MAX_STATUS_GRANTS_PER_RUN)
        .execute()
        .data
        or []
    )

    started = time.time()
    checked = 0
    changed = 0
    fetcher = PoliteFetcher()
    print(f"[status_poller] {policy_summary()}")

    for grant in grants:
        target = grant.get("official_portal_url") or grant.get("source_url")
        if not target:
            continue

        result = fetcher.fetch(target, etag=grant.get("etag"))
        if result.reason == "robots_disallow" or result.skipped and result.failed:
            continue
        if result.status_code == 0:
            sb.table("crawl_logs").insert(
                {
                    "target_app": "grantdeck",
                    "status": "FAILED",
                    "error_message": (result.reason or "fetch_failed")[:400],
                    "started_at": utc_now(),
                    "finished_at": utc_now(),
                    "fetched_count": 0,
                    "inserted_count": 0,
                    "merged_count": 0,
                    "duration_ms": int((time.time() - started) * 1000),
                }
            ).execute()
            continue

        checked += 1
        if result.status_code == 304:
            sb.table("grants").update({"last_checked_at": utc_now()}).eq(
                "id", grant["id"]
            ).execute()
            continue

        new_status, keywords = detect_status(result.text)
        patch = {"last_checked_at": utc_now()}
        if result.etag:
            patch["etag"] = result.etag

        if new_status and new_status != grant["status"]:
            patch["status"] = new_status
            patch["updated_at"] = utc_now()
            sb.table("grant_revisions").insert(
                {
                    "grant_id": grant["id"],
                    "change_type": (
                        "budget_exhausted"
                        if new_status == "budget_exhausted"
                        else "status_changed"
                    ),
                    "previous_status": grant["status"],
                    "new_status": new_status,
                    "detected_keywords": keywords,
                    "note": "status_poller keyword/ETag check",
                    "raw_snapshot": {
                        "url": target,
                        "status_code": result.status_code,
                    },
                }
            ).execute()
            changed += 1

        sb.table("grants").update(patch).eq("id", grant["id"]).execute()

    sb.table("crawl_logs").insert(
        {
            "target_app": "grantdeck",
            "status": "SUCCESS" if checked else "PARTIAL",
            "started_at": utc_now(),
            "finished_at": utc_now(),
            "fetched_count": checked,
            "inserted_count": 0,
            "merged_count": changed,
            "duration_ms": int((time.time() - started) * 1000),
            "error_message": None,
        }
    ).execute()
    print(f"[status_poller] checked={checked} changed={changed}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
