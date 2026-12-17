#!/usr/bin/env python3
"""GrantDeck Unsplash free-tier staggered harvester.

Cron: every 2 hours (`0 */2 * * *`).
Hard rules:
  - Never exceed 45 Unsplash API calls per rolling hour (shared soft counter).
  - Tiny batches (default 6 keywords / run) with multi-second gaps.
  - On collection failure: retry ≤6 times / UTC day, ≥1 hour apart
    (local state file — long-horizon cache fill, not realtime).
"""

from __future__ import annotations

import json
import os
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import quote

import httpx
from dotenv import load_dotenv

# Allow importing crawl_policy from bots/grantdeck-bot
sys.path.insert(
    0, str(Path(__file__).resolve().parents[1] / "bots" / "grantdeck-bot")
)
from crawl_policy import (  # noqa: E402
    MAX_FAIL_RETRIES_PER_DAY,
    MIN_FAIL_RETRY_HOURS,
    UNSPLASH_HARVEST_PER_RUN,
    UNSPLASH_HOURLY_HARD_CAP,
    UNSPLASH_INTER_REQUEST_SEC,
    UNSPLASH_REMAINING_ABORT,
    next_utc_midnight,
    start_of_utc_day,
    utc_now,
)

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

STATE_PATH = Path(
    os.environ.get(
        "UNSPLASH_HARVEST_STATE",
        str(Path(__file__).resolve().parent / ".unsplash_harvest_state.json"),
    )
)


def hour_bucket() -> int:
    return datetime.now(timezone.utc).hour // 2


def keywords_for_run(count: int) -> list[str]:
    start = (hour_bucket() * count) % len(KEYWORDS)
    picked: list[str] = []
    for i in range(count):
        picked.append(KEYWORDS[(start + i) % len(KEYWORDS)])
    return picked


def load_state() -> dict:
    if not STATE_PATH.exists():
        return {
            "hour_window_start": None,
            "hourly_requests": 0,
            "fail_window_start": None,
            "fail_count_day": 0,
            "next_retry_at": None,
        }
    try:
        return json.loads(STATE_PATH.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {
            "hour_window_start": None,
            "hourly_requests": 0,
            "fail_window_start": None,
            "fail_count_day": 0,
            "next_retry_at": None,
        }


def save_state(state: dict) -> None:
    try:
        STATE_PATH.write_text(json.dumps(state, indent=2), encoding="utf-8")
    except OSError as exc:
        print(f"[harvester] warn: could not persist state ({exc})")


def parse_iso(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


def roll_hourly(state: dict, now: datetime) -> None:
    start = parse_iso(state.get("hour_window_start"))
    if start is None or (now - start) >= timedelta(hours=1):
        state["hour_window_start"] = now.isoformat()
        state["hourly_requests"] = 0


def roll_fail_day(state: dict, now: datetime) -> None:
    window = parse_iso(state.get("fail_window_start"))
    day = start_of_utc_day(now)
    if window is None or window < day:
        state["fail_window_start"] = day.isoformat()
        state["fail_count_day"] = 0


def can_retry_now(state: dict, now: datetime) -> bool:
    nxt = parse_iso(state.get("next_retry_at"))
    if nxt and now < nxt:
        print(f"[harvester] fail cooldown until {nxt.isoformat()} — skip")
        return False
    roll_fail_day(state, now)
    if int(state.get("fail_count_day") or 0) >= MAX_FAIL_RETRIES_PER_DAY:
        defer = next_utc_midnight(now) + timedelta(minutes=15)
        state["next_retry_at"] = defer.isoformat()
        print(f"[harvester] daily fail budget exhausted — defer to {defer.isoformat()}")
        return False
    return True


def record_failure(state: dict, now: datetime, reason: str) -> None:
    roll_fail_day(state, now)
    count = int(state.get("fail_count_day") or 0) + 1
    state["fail_count_day"] = count
    if count >= MAX_FAIL_RETRIES_PER_DAY:
        nxt = next_utc_midnight(now) + timedelta(minutes=15)
    else:
        nxt = now + timedelta(hours=max(MIN_FAIL_RETRY_HOURS, 1.0))
    state["next_retry_at"] = nxt.isoformat()
    print(
        f"[harvester] failure ({reason}) count={count}/{MAX_FAIL_RETRIES_PER_DAY} "
        f"next={nxt.isoformat()}"
    )


def record_success(state: dict, now: datetime) -> None:
    state["fail_count_day"] = 0
    state["fail_window_start"] = start_of_utc_day(now).isoformat()
    state["next_retry_at"] = None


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

    now = utc_now()
    state = load_state()
    if not can_retry_now(state, now):
        save_state(state)
        return 0

    roll_hourly(state, now)
    remaining_budget = UNSPLASH_HOURLY_HARD_CAP - int(state.get("hourly_requests") or 0)
    if remaining_budget <= 0:
        print(
            f"[harvester] hourly hard cap {UNSPLASH_HOURLY_HARD_CAP} reached — skip"
        )
        save_state(state)
        return 0

    per_run = min(UNSPLASH_HARVEST_PER_RUN, remaining_budget, 8)
    gap = max(UNSPLASH_INTER_REQUEST_SEC, 5.0)

    sb = create_client(supabase_url, service_key)
    orientation = "landscape"
    inserted = 0
    had_hard_failure = False

    with httpx.Client(timeout=20.0) as client:
        for query in keywords_for_run(per_run):
            roll_hourly(state, utc_now())
            if int(state.get("hourly_requests") or 0) >= UNSPLASH_HOURLY_HARD_CAP:
                print("[harvester] hourly hard cap hit mid-run — stop")
                break

            url = (
                "https://api.unsplash.com/search/photos"
                f"?query={quote(query)}&orientation={orientation}&per_page=1"
                "&content_filter=high"
            )
            try:
                res = client.get(
                    url,
                    headers={"Authorization": f"Client-ID {access_key}"},
                )
            except Exception as exc:  # noqa: BLE001
                record_failure(state, utc_now(), str(exc)[:120])
                had_hard_failure = True
                break

            state["hourly_requests"] = int(state.get("hourly_requests") or 0) + 1
            remaining = int(res.headers.get("X-Ratelimit-Remaining", "99"))
            if remaining <= UNSPLASH_REMAINING_ABORT:
                print(f"[harvester] rate remaining={remaining}; stopping early")
                break
            if res.status_code == 429 or res.status_code >= 500:
                record_failure(state, utc_now(), f"http_{res.status_code}")
                had_hard_failure = True
                break
            if res.status_code != 200:
                print(f"[harvester] unsplash {res.status_code} for {query}")
                time.sleep(gap)
                continue

            results = res.json().get("results") or []
            if not results:
                time.sleep(gap)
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
            time.sleep(gap)

    if inserted > 0 and not had_hard_failure:
        record_success(state, utc_now())
    save_state(state)

    print(
        f"[harvester] done inserted={inserted} "
        f"hourly={state.get('hourly_requests')}/{UNSPLASH_HOURLY_HARD_CAP}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
