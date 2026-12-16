#!/usr/bin/env python3
"""GrantDeck Unsplash free-tier staggered harvester.

Cron: every 2 hours (`0 */2 * * *`).
Each run fetches ONLY 5–8 editorial keywords (~10–16 req / 2hr) and stores
hotlink URLs into shared `unsplash_photo_cache` (no re-hosting).
"""

from __future__ import annotations

import os
import sys
import time
from datetime import datetime, timezone
from urllib.parse import quote

import httpx
from dotenv import load_dotenv

KEYWORDS = [
    "tokyo office architecture",
    "japanese business meeting",
    "startup notebook desk",
    "tokyo skyline morning",
    "editorial stationery desk",
    "modern coworking japan",
    "founder whiteboard session",
    "paper documents stamp",
    "city hall japan exterior",
    "minimal laptop cafe tokyo",
    "grant application paperwork",
    "sunlit office window japan",
]


def hour_bucket() -> int:
    return datetime.now(timezone.utc).hour // 2


def keywords_for_run(count: int = 6) -> list[str]:
    start = (hour_bucket() * count) % len(KEYWORDS)
    picked: list[str] = []
    for i in range(count):
        picked.append(KEYWORDS[(start + i) % len(KEYWORDS)])
    return picked


def main() -> int:
    load_dotenv()
    access_key = os.environ.get("UNSPLASH_ACCESS_KEY")
    supabase_url = os.environ.get("NEXT_PUBLIC_SUPABASE_URL") or os.environ.get(
        "SUPABASE_URL"
    )
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")

    if not access_key:
        print("[harvester] UNSPLASH_ACCESS_KEY missing — skip (graceful)")
        return 0
    if not supabase_url or not service_key:
        print("[harvester] Supabase env missing — skip")
        return 0

    try:
        from supabase import create_client
    except ImportError:
        print("[harvester] supabase package missing")
        return 1

    sb = create_client(supabase_url, service_key)
    orientation = "landscape"
    inserted = 0

    with httpx.Client(timeout=20.0) as client:
        for query in keywords_for_run(6):
            url = (
                "https://api.unsplash.com/search/photos"
                f"?query={quote(query)}&orientation={orientation}&per_page=1"
                "&content_filter=high"
            )
            res = client.get(
                url,
                headers={"Authorization": f"Client-ID {access_key}"},
            )
            remaining = int(res.headers.get("X-Ratelimit-Remaining", "99"))
            if remaining <= 5:
                print(f"[harvester] rate remaining={remaining}; stopping early")
                break
            if res.status_code != 200:
                print(f"[harvester] unsplash {res.status_code} for {query}")
                time.sleep(1.2)
                continue

            results = res.json().get("results") or []
            if not results:
                time.sleep(1.0)
                continue
            hit = results[0]
            row = {
                "app_scope": "grantdeck",
                "query_key": query,
                "orientation": orientation,
                "photo_id": hit["id"],
                "regular_url": hit["urls"]["regular"],
                "small_url": hit["urls"]["small"],
                "blur_hash": hit.get("blur_hash"),
                "avg_color": hit.get("color"),
                "alt_text": hit.get("alt_description"),
                "photographer_name": hit["user"]["name"],
                "photographer_url": hit["user"]["links"]["html"],
                "unsplash_url": hit["links"]["html"],
                "download_location": hit["links"].get("download_location"),
                "fetched_at": datetime.now(timezone.utc).isoformat(),
            }
            sb.table("unsplash_photo_cache").upsert(
                row, on_conflict="query_key,orientation,photo_id"
            ).execute()
            inserted += 1
            print(f"[harvester] cached: {query}")
            time.sleep(1.1)

    print(f"[harvester] done inserted={inserted}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
