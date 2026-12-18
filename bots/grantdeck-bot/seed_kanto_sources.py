"""Idempotent seed of Wave-1 Kanto crawl_sources + regional reference grants."""

from __future__ import annotations

import hashlib
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse

from supabase import create_client

from supabase_env import missing_supabase_message, supabase_credentials

# Stagger next_crawl_at across ~24h so hourly workers stay gentle.
SOURCES = [
    # National (also in seed_sources_and_grants — upsert keeps them aligned)
    {
        "source_key": "jgrants_portal",
        "name": "J-Grants Portal",
        "adapter_type": "html",
        # robots.txt allows only /index.html (Disallow: /)
        "target_url": "https://www.jgrants-portal.go.jp/index.html",
        "permission_status": "APPROVED",
        "target_apps": ["grantdeck"],
        "crawl_interval_hours": 36,
        "priority": 10,
        "prefecture_code": None,
        "tokyo_area_code": None,
        "default_topic_keys": ["support", "subsidy", "business"],
        "notes": "National subsidy portal",
        "stagger_hours": 0,
    },
    {
        "source_key": "mirasapo_plus",
        "name": "Mirasapo Plus",
        "adapter_type": "html",
        "target_url": "https://mirasapo-plus.go.jp/",
        "permission_status": "APPROVED",
        "target_apps": ["grantdeck"],
        "crawl_interval_hours": 36,
        "priority": 20,
        "prefecture_code": None,
        "tokyo_area_code": None,
        "default_topic_keys": ["support", "subsidy", "business"],
        "notes": "SME / IT subsidy hub",
        "stagger_hours": 3,
    },
    {
        "source_key": "jetro_startup",
        "name": "JETRO Startup",
        "adapter_type": "html",
        "target_url": "https://www.jetro.go.jp/invest/",
        "permission_status": "APPROVED",
        "target_apps": ["grantdeck"],
        "crawl_interval_hours": 48,
        "priority": 30,
        "prefecture_code": None,
        "tokyo_area_code": None,
        "default_topic_keys": ["investment", "support", "business"],
        "notes": "Inbound investment / foreign founder",
        "stagger_hours": 6,
    },
    # Prefectures
    {
        "source_key": "tokyo_sangyo_rodo",
        "name": "Tokyo Metropolitan Industry & Labor",
        "adapter_type": "html",
        "target_url": "https://www.sangyo-rodo.metro.tokyo.lg.jp/",
        "permission_status": "APPROVED",
        "target_apps": ["grantdeck"],
        "crawl_interval_hours": 36,
        "priority": 40,
        "prefecture_code": "TOKYO",
        "tokyo_area_code": None,
        "default_topic_keys": ["support", "hiring", "business", "subsidy"],
        "notes": "Tokyo prefecture SME / startup hub",
        "stagger_hours": 2,
    },
    {
        "source_key": "kanagawa_sangyo",
        "name": "Kanagawa Prefecture Industry",
        "adapter_type": "html",
        "target_url": "https://www.pref.kanagawa.jp/docs/b6g/",
        "permission_status": "APPROVED",
        "target_apps": ["grantdeck"],
        "crawl_interval_hours": 36,
        "priority": 50,
        "prefecture_code": "KANAGAWA",
        "tokyo_area_code": None,
        "default_topic_keys": ["support", "business", "hiring", "investment"],
        "notes": "Kanagawa industry / labor",
        "stagger_hours": 5,
    },
    {
        "source_key": "chiba_sanshin",
        "name": "Chiba Prefecture Commerce & Industry",
        "adapter_type": "html",
        "target_url": "https://www.pref.chiba.lg.jp/sanshin/",
        "permission_status": "APPROVED",
        "target_apps": ["grantdeck"],
        "crawl_interval_hours": 36,
        "priority": 60,
        "prefecture_code": "CHIBA",
        "tokyo_area_code": None,
        "default_topic_keys": ["support", "business", "hiring"],
        "notes": "Chiba commerce / industry",
        "stagger_hours": 8,
    },
    {
        "source_key": "saitama_sangyo",
        "name": "Saitama Prefecture Industry & Labor",
        "adapter_type": "html",
        "target_url": "https://www.pref.saitama.lg.jp/a0801/",
        "permission_status": "APPROVED",
        "target_apps": ["grantdeck"],
        "crawl_interval_hours": 36,
        "priority": 70,
        "prefecture_code": "SAITAMA",
        "tokyo_area_code": None,
        "default_topic_keys": ["support", "business", "hiring"],
        "notes": "Saitama industry / labor",
        "stagger_hours": 11,
    },
    # Major cities
    {
        "source_key": "yokohama_business",
        "name": "Yokohama City Business",
        "adapter_type": "html",
        "target_url": "https://www.city.yokohama.lg.jp/business/",
        "permission_status": "APPROVED",
        "target_apps": ["grantdeck"],
        "crawl_interval_hours": 48,
        "priority": 80,
        "prefecture_code": "KANAGAWA",
        "tokyo_area_code": "Yokohama-shi",
        "default_topic_keys": ["support", "business", "investment"],
        "notes": "Yokohama SME / startup",
        "stagger_hours": 14,
    },
    {
        "source_key": "kawasaki_economy",
        "name": "Kawasaki City Economy",
        "adapter_type": "html",
        "target_url": "https://www.city.kawasaki.jp/shisei/category/74-3-0-0-0-0-0-0-0-0.html",
        "permission_status": "APPROVED",
        "target_apps": ["grantdeck"],
        "crawl_interval_hours": 48,
        "priority": 90,
        "prefecture_code": "KANAGAWA",
        "tokyo_area_code": "Kawasaki-shi",
        "default_topic_keys": ["investment", "support", "business"],
        "notes": "Kawasaki economy / investment",
        "stagger_hours": 17,
    },
    {
        "source_key": "chiba_city_keizai",
        "name": "Chiba City Economy",
        "adapter_type": "html",
        "target_url": "https://www.city.chiba.jp/keizai/",
        "permission_status": "APPROVED",
        "target_apps": ["grantdeck"],
        "crawl_interval_hours": 48,
        "priority": 100,
        "prefecture_code": "CHIBA",
        "tokyo_area_code": "Chiba-shi",
        "default_topic_keys": ["support", "hiring", "business"],
        "notes": "Chiba city economy",
        "stagger_hours": 20,
    },
    {
        "source_key": "saitama_city_keizai",
        "name": "Saitama City Economy",
        "adapter_type": "html",
        "target_url": "https://www.city.saitama.jp/002/002/",
        "permission_status": "APPROVED",
        "target_apps": ["grantdeck"],
        "crawl_interval_hours": 48,
        "priority": 110,
        "prefecture_code": "SAITAMA",
        "tokyo_area_code": "Saitama-shi",
        "default_topic_keys": ["support", "business", "subsidy"],
        "notes": "Saitama city economy",
        "stagger_hours": 22,
    },
]


def url_hash(url: str) -> str:
    return hashlib.sha256(url.strip().lower().encode("utf-8")).hexdigest()


def host_of(url: str) -> str:
    return (urlparse(url).hostname or "").lower()


def main() -> int:
    creds = supabase_credentials()
    if not creds:
        # Exit 0 so scheduled Actions do not spam failure mail when secrets are unset.
        print(missing_supabase_message("seed_kanto"))
        return 0

    url, key = creds
    sb = create_client(url, key)
    now = datetime.now(timezone.utc)

    for source in SOURCES:
        payload = {k: v for k, v in source.items() if k != "stagger_hours"}
        payload["host"] = host_of(source["target_url"])
        payload["is_active"] = True
        payload["next_crawl_at"] = (
            now + timedelta(hours=int(source["stagger_hours"]))
        ).isoformat()
        payload["updated_at"] = now.isoformat()
        sb.table("crawl_sources").upsert(payload, on_conflict="source_key").execute()

    deadline = (now + timedelta(days=30)).isoformat()
    regional_grants = [
        {
            "source_url": "https://www.city.yokohama.lg.jp/business/#seed",
            "source_url_hash": url_hash("https://www.city.yokohama.lg.jp/business/#seed"),
            "external_id": "seed-yokohama-support",
            "title_ja": "横浜市 創業・経営支援（参考シード）",
            "title_en": "Yokohama startup/business support (seed)",
            "title_ko": "요코하마 창업·경영 지원 (시드)",
            "summary_ja": "横浜市内事業者向け支援メニューの参考レコード。",
            "summary_en": "Reference seed for Yokohama business support menus.",
            "summary_ko": "요코하마 시내 사업자 지원 메뉴 참고 시드.",
            "agency_name_ja": "横浜市経済局",
            "agency_name_en": "City of Yokohama",
            "agency_name_ko": "요코하마시 경제국",
            "grant_kind": "subsidy",
            "category_key": "tokyo_local",
            "max_amount_jpy": 2_500_000,
            "foreigner_eligible": True,
            "nationwide": False,
            "prefecture_code": "KANAGAWA",
            "tokyo_area_code": "Yokohama-shi",
            "topic_keys": ["support", "business"],
            "application_deadline_at": deadline,
            "status": "open",
            "eligibility_quote_ja": "「横浜市内で事業を営む又は営む予定であること」",
            "deadline_quote_ja": "「各メニューの募集期間を公式ページで確認」",
            "official_portal_url": "https://www.city.yokohama.lg.jp/business/",
            "collected_at": now.isoformat(),
        },
        {
            "source_url": "https://www.city.kawasaki.jp/#seed-invest",
            "source_url_hash": url_hash("https://www.city.kawasaki.jp/#seed-invest"),
            "external_id": "seed-kawasaki-invest",
            "title_ja": "川崎市 企業誘致・投資支援（参考シード）",
            "title_en": "Kawasaki investment support (seed)",
            "title_ko": "가와사키 투자 지원 (시드)",
            "summary_ja": "川崎市の立地・投資相談向け参考レコード。",
            "summary_en": "Reference seed for Kawasaki investment attraction.",
            "summary_ko": "가와사키 입지·투자 상담 참고 시드.",
            "agency_name_ja": "川崎市経済労働局",
            "agency_name_en": "City of Kawasaki",
            "agency_name_ko": "가와사키시 경제노동국",
            "grant_kind": "subsidy",
            "category_key": "investment",
            "max_amount_jpy": 10_000_000,
            "foreigner_eligible": True,
            "nationwide": False,
            "prefecture_code": "KANAGAWA",
            "tokyo_area_code": "Kawasaki-shi",
            "topic_keys": ["investment", "business"],
            "application_deadline_at": deadline,
            "status": "open",
            "eligibility_quote_ja": "「川崎市内への投資・拠点設置を計画していること」",
            "deadline_quote_ja": "「通年相談（個別メニューの締切は別途）」",
            "official_portal_url": "https://www.city.kawasaki.jp/",
            "collected_at": now.isoformat(),
        },
        {
            "source_url": "https://www.city.chiba.jp/keizai/#seed",
            "source_url_hash": url_hash("https://www.city.chiba.jp/keizai/#seed"),
            "external_id": "seed-chiba-hiring",
            "title_ja": "千葉市 雇用・人材支援（参考シード）",
            "title_en": "Chiba City hiring support (seed)",
            "title_ko": "치바시 고용·인재 지원 (시드)",
            "summary_ja": "千葉市の採用・人材育成支援の参考レコード。",
            "summary_en": "Reference seed for Chiba hiring / talent support.",
            "summary_ko": "치바시 채용·인재 육성 지원 참고 시드.",
            "agency_name_ja": "千葉市経済農政局",
            "agency_name_en": "City of Chiba",
            "agency_name_ko": "치바시 경제농정국",
            "grant_kind": "grant",
            "category_key": "employment",
            "max_amount_jpy": 1_500_000,
            "foreigner_eligible": False,
            "nationwide": False,
            "prefecture_code": "CHIBA",
            "tokyo_area_code": "Chiba-shi",
            "topic_keys": ["hiring", "support"],
            "application_deadline_at": deadline,
            "status": "open",
            "eligibility_quote_ja": "「千葉市内に事業所を有すること」",
            "deadline_quote_ja": "「各助成金の申請期間を公式案内で確認」",
            "official_portal_url": "https://www.city.chiba.jp/keizai/",
            "collected_at": now.isoformat(),
        },
        {
            "source_url": "https://www.city.saitama.jp/002/002/#seed",
            "source_url_hash": url_hash("https://www.city.saitama.jp/002/002/#seed"),
            "external_id": "seed-saitama-sme",
            "title_ja": "さいたま市 中小企業・創業支援（参考シード）",
            "title_en": "Saitama City SME support (seed)",
            "title_ko": "사이타마시 중소기업·창업 지원 (시드)",
            "summary_ja": "さいたま市の中小企業支援メニュー参考レコード。",
            "summary_en": "Reference seed for Saitama City SME menus.",
            "summary_ko": "사이타마시 중소기업 지원 메뉴 참고 시드.",
            "agency_name_ja": "さいたま市経済局",
            "agency_name_en": "City of Saitama",
            "agency_name_ko": "사이타마시 경제국",
            "grant_kind": "subsidy",
            "category_key": "business",
            "max_amount_jpy": 3_000_000,
            "foreigner_eligible": True,
            "nationwide": False,
            "prefecture_code": "SAITAMA",
            "tokyo_area_code": "Saitama-shi",
            "topic_keys": ["support", "business", "subsidy"],
            "application_deadline_at": deadline,
            "status": "open",
            "eligibility_quote_ja": "「さいたま市内で事業を行う中小企業者等」",
            "deadline_quote_ja": "「募集期間は各事業の募集要項を参照」",
            "official_portal_url": "https://www.city.saitama.jp/002/002/",
            "collected_at": now.isoformat(),
        },
    ]

    for grant in regional_grants:
        sb.table("grants").upsert(grant, on_conflict="source_url_hash").execute()

    print(
        f"[seed_kanto] upserted {len(SOURCES)} sources and {len(regional_grants)} grants"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
