"""Reuse-first coverage report for Kanto cities × topic buckets.

For each picker_visible city in KANAGAWA / CHIBA / SAITAMA, count open/upcoming
grants that match:
  1) tokyo_area_code = city
  2) else prefecture_code = pref (any city)
  3) else nationwide

Emits gap cells (city + topic with zero city-level rows AND thin pref coverage)
so seed_kanto_sources Wave-2 only adds sources where reuse is insufficient.
"""

from __future__ import annotations

import json
from collections import defaultdict

from supabase import create_client

from supabase_env import missing_supabase_message, supabase_credentials

TOPIC_BUCKETS = ("support", "investment", "hiring", "business")
PREFS = ("KANAGAWA", "CHIBA", "SAITAMA")

# Prefer adding city sources only when city-level is empty and pref-level open
# grants for that topic are below this threshold (reuse gate).
PREF_THIN_THRESHOLD = 2

# High-ROI Wave-2 candidates (must also be picker_visible in tokyo_areas).
WAVE2_PRIORITY = {
    "Sagamihara-shi",
    "Yokosuka-shi",
    "Fujisawa-shi",
    "Funabashi-shi",
    "Matsudo-shi",
    "Kashiwa-shi",
    "Ichikawa-shi",
    "Kawaguchi-shi",
    "Kawagoe-shi",
    "Tokorozawa-shi",
    "Koshigaya-shi",
}


def _topics_of(row: dict) -> set[str]:
    keys = row.get("topic_keys") or []
    return {str(k) for k in keys}


def main() -> int:
    creds = supabase_credentials()
    if not creds:
        print(missing_supabase_message("kanto_coverage_report"))
        return 0

    url, key = creds
    sb = create_client(url, key)

    areas_res = (
        sb.table("tokyo_areas")
        .select("code,prefecture_code,name_ja,picker_visible")
        .eq("picker_visible", True)
        .in_("prefecture_code", list(PREFS))
        .execute()
    )
    cities = areas_res.data or []

    grants_res = (
        sb.table("grants")
        .select(
            "id,prefecture_code,tokyo_area_code,nationwide,topic_keys,status,category_key"
        )
        .in_("status", ["open", "upcoming"])
        .execute()
    )
    grants = grants_res.data or []

    sources_res = (
        sb.table("crawl_sources")
        .select("source_key,prefecture_code,tokyo_area_code,default_topic_keys")
        .contains("target_apps", ["grantdeck"])
        .eq("is_active", True)
        .execute()
    )
    sources = sources_res.data or []
    sourced_cities = {
        s.get("tokyo_area_code")
        for s in sources
        if s.get("tokyo_area_code")
    }

    # Pre-index grants
    by_city: dict[str, list[dict]] = defaultdict(list)
    by_pref: dict[str, list[dict]] = defaultdict(list)
    nationwide: list[dict] = []
    for g in grants:
        if g.get("nationwide"):
            nationwide.append(g)
        pref = g.get("prefecture_code")
        city = g.get("tokyo_area_code")
        if pref:
            by_pref[pref].append(g)
        if city:
            by_city[city].append(g)

    gaps: list[dict] = []
    summary_rows: list[dict] = []

    for area in cities:
        code = area["code"]
        pref = area["prefecture_code"]
        city_grants = by_city.get(code, [])
        pref_grants = by_pref.get(pref, [])

        for topic in TOPIC_BUCKETS:
            city_n = sum(1 for g in city_grants if topic in _topics_of(g))
            pref_n = sum(1 for g in pref_grants if topic in _topics_of(g))
            nation_n = sum(1 for g in nationwide if topic in _topics_of(g))
            row = {
                "city": code,
                "name_ja": area.get("name_ja"),
                "prefecture": pref,
                "topic": topic,
                "city_grants": city_n,
                "pref_grants": pref_n,
                "nationwide_grants": nation_n,
                "has_city_source": code in sourced_cities,
                "wave2_priority": code in WAVE2_PRIORITY,
            }
            summary_rows.append(row)

            # Gap: no city-level grant for topic, pref coverage thin, priority city
            if (
                city_n == 0
                and pref_n < PREF_THIN_THRESHOLD
                and code in WAVE2_PRIORITY
                and code not in sourced_cities
            ):
                gaps.append(
                    {
                        **row,
                        "reason": "no_city_grant_and_thin_pref",
                        "reuse_note": (
                            f"nationwide={nation_n} still available via quest or()"
                        ),
                    }
                )

    # Collapse gaps to unique cities (topics union) for seed planning
    city_gap_topics: dict[str, set[str]] = defaultdict(set)
    for g in gaps:
        city_gap_topics[g["city"]].add(g["topic"])

    seed_plan = [
        {
            "tokyo_area_code": city,
            "suggested_topics": sorted(topics),
            "already_sourced": city in sourced_cities,
        }
        for city, topics in sorted(city_gap_topics.items())
    ]

    report = {
        "policy": "reuse-first",
        "prefs": list(PREFS),
        "topic_buckets": list(TOPIC_BUCKETS),
        "pref_thin_threshold": PREF_THIN_THRESHOLD,
        "counts": {
            "picker_visible_cities": len(cities),
            "open_upcoming_grants": len(grants),
            "grantdeck_sources": len(sources),
            "gap_cells": len(gaps),
            "cities_needing_source": len(seed_plan),
        },
        "seed_plan": seed_plan,
        "gap_cells": gaps,
    }

    print(json.dumps(report, ensure_ascii=False, indent=2))
    print(
        f"[kanto_coverage_report] cities={len(cities)} "
        f"grants={len(grants)} gap_cells={len(gaps)} "
        f"seed_cities={len(seed_plan)}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
