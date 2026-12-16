"""Idempotent seed of GrantDeck crawl_sources + reference grants (mock-first)."""

from __future__ import annotations

import hashlib
import os
from datetime import datetime, timedelta, timezone

from dotenv import load_dotenv
from supabase import create_client


SOURCES = [
    {
        "source_key": "jgrants_portal",
        "name": "J-Grants Portal",
        "adapter_type": "html",
        "target_url": "https://www.jgrants-portal.go.jp/",
        "permission_status": "APPROVED",
        "target_apps": ["grantdeck"],
        "crawl_interval_hours": 24,
        "notes": "Official national subsidy portal",
    },
    {
        "source_key": "mirasapo_plus",
        "name": "Mirasapo Plus",
        "adapter_type": "html",
        "target_url": "https://mirasapo-plus.go.jp/",
        "permission_status": "APPROVED",
        "target_apps": ["grantdeck"],
        "crawl_interval_hours": 24,
        "notes": "SME digitalization / IT subsidy hub",
    },
    {
        "source_key": "jetro_startup",
        "name": "JETRO Startup",
        "adapter_type": "html",
        "target_url": "https://www.jetro.go.jp/",
        "permission_status": "APPROVED",
        "target_apps": ["grantdeck"],
        "crawl_interval_hours": 48,
        "notes": "Inbound / foreign founder programs",
    },
]


def url_hash(url: str) -> str:
    return hashlib.sha256(url.strip().lower().encode("utf-8")).hexdigest()


def main() -> int:
    load_dotenv()
    # Also try repo-root .env.local conventions via env already exported in CI.
    url = os.environ.get("NEXT_PUBLIC_SUPABASE_URL") or os.environ.get("SUPABASE_URL")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key:
        print("[seed] missing Supabase env")
        return 1

    sb = create_client(url, key)
    for source in SOURCES:
        sb.table("crawl_sources").upsert(source, on_conflict="source_key").execute()

    deadline = (datetime.now(timezone.utc) + timedelta(days=14)).isoformat()
    grants = [
        {
            "source_url": "https://www.jgrants-portal.go.jp/#seed-startup",
            "source_url_hash": url_hash("https://www.jgrants-portal.go.jp/#seed-startup"),
            "external_id": "seed-startup-2026",
            "title_ja": "創業補助金（参考シード）",
            "title_en": "Startup Subsidy (seed)",
            "title_ko": "창업 보조금 (시드)",
            "summary_ja": "創業初期の販路・設備を支援する参考レコード。",
            "summary_en": "Reference seed record for early-stage founders.",
            "summary_ko": "창업 초기 참고 시드 레코드.",
            "agency_name_ja": "中小企業庁 / J-Grants",
            "agency_name_en": "SME Agency / J-Grants",
            "agency_name_ko": "중소기업청 / J-Grants",
            "grant_kind": "subsidy",
            "category_key": "startup",
            "max_amount_jpy": 5_000_000,
            "foreigner_eligible": True,
            "nationwide": True,
            "application_deadline_at": deadline,
            "status": "open",
            "eligibility_quote_ja": "「日本国内で創業する個人事業主又は会社」",
            "deadline_quote_ja": "「応募締切：公募終了日の17時まで（必着）」",
            "official_portal_url": "https://www.jgrants-portal.go.jp/",
        },
        {
            "source_url": "https://mirasapo-plus.go.jp/#seed-itdx",
            "source_url_hash": url_hash("https://mirasapo-plus.go.jp/#seed-itdx"),
            "external_id": "seed-it-dx",
            "title_ja": "IT導入補助金 通常枠（参考シード）",
            "title_en": "IT Introduction Subsidy (seed)",
            "title_ko": "IT 도입 보조금 (시드)",
            "summary_ja": "ソフトウェア導入費用の一部を補助する参考レコード。",
            "summary_en": "Reference seed for software adoption subsidy.",
            "summary_ko": "소프트웨어 도입 보조 참고 시드.",
            "agency_name_ja": "ミラサポplus",
            "agency_name_en": "Mirasapo Plus",
            "agency_name_ko": "미라사포 플러스",
            "grant_kind": "subsidy",
            "category_key": "it_dx",
            "max_amount_jpy": 4_500_000,
            "foreigner_eligible": False,
            "nationwide": True,
            "application_deadline_at": deadline,
            "status": "open",
            "eligibility_quote_ja": "「中小企業・小規模事業者であること」",
            "deadline_quote_ja": "「交付申請の締切は各回の締切日時を参照」",
            "official_portal_url": "https://mirasapo-plus.go.jp/",
        },
    ]

    for grant in grants:
        sb.table("grants").upsert(grant, on_conflict="source_url_hash").execute()

    print(f"[seed] upserted {len(SOURCES)} sources and {len(grants)} grants")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
