"""Normalization helpers for Japanese job postings."""

from __future__ import annotations

import hashlib
import json
import re
import unicodedata
from dataclasses import dataclass
from html import unescape
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

import policy

# (code, Japanese stem, English name)
PREFECTURES: tuple[tuple[str, str, str], ...] = (
    ("HOKKAIDO", "北海道", "hokkaido"),
    ("AOMORI", "青森", "aomori"),
    ("IWATE", "岩手", "iwate"),
    ("MIYAGI", "宮城", "miyagi"),
    ("AKITA", "秋田", "akita"),
    ("YAMAGATA", "山形", "yamagata"),
    ("FUKUSHIMA", "福島", "fukushima"),
    ("IBARAKI", "茨城", "ibaraki"),
    ("TOCHIGI", "栃木", "tochigi"),
    ("GUNMA", "群馬", "gunma"),
    ("SAITAMA", "埼玉", "saitama"),
    ("CHIBA", "千葉", "chiba"),
    ("TOKYO", "東京", "tokyo"),
    ("KANAGAWA", "神奈川", "kanagawa"),
    ("NIIGATA", "新潟", "niigata"),
    ("TOYAMA", "富山", "toyama"),
    ("ISHIKAWA", "石川", "ishikawa"),
    ("FUKUI", "福井", "fukui"),
    ("YAMANASHI", "山梨", "yamanashi"),
    ("NAGANO", "長野", "nagano"),
    ("GIFU", "岐阜", "gifu"),
    ("SHIZUOKA", "静岡", "shizuoka"),
    ("AICHI", "愛知", "aichi"),
    ("MIE", "三重", "mie"),
    ("SHIGA", "滋賀", "shiga"),
    ("KYOTO", "京都", "kyoto"),
    ("OSAKA", "大阪", "osaka"),
    ("HYOGO", "兵庫", "hyogo"),
    ("NARA", "奈良", "nara"),
    ("WAKAYAMA", "和歌山", "wakayama"),
    ("TOTTORI", "鳥取", "tottori"),
    ("SHIMANE", "島根", "shimane"),
    ("OKAYAMA", "岡山", "okayama"),
    ("HIROSHIMA", "広島", "hiroshima"),
    ("YAMAGUCHI", "山口", "yamaguchi"),
    ("TOKUSHIMA", "徳島", "tokushima"),
    ("KAGAWA", "香川", "kagawa"),
    ("EHIME", "愛媛", "ehime"),
    ("KOCHI", "高知", "kochi"),
    ("FUKUOKA", "福岡", "fukuoka"),
    ("SAGA", "佐賀", "saga"),
    ("NAGASAKI", "長崎", "nagasaki"),
    ("KUMAMOTO", "熊本", "kumamoto"),
    ("OITA", "大分", "oita"),
    ("MIYAZAKI", "宮崎", "miyazaki"),
    ("KAGOSHIMA", "鹿児島", "kagoshima"),
    ("OKINAWA", "沖縄", "okinawa"),
)

# (English, Japanese, prefecture code)
CITIES: tuple[tuple[str, str, str], ...] = (
    ("yokohama", "横浜市", "KANAGAWA"),
    ("kawasaki", "川崎市", "KANAGAWA"),
    ("nagoya", "名古屋市", "AICHI"),
    ("kobe", "神戸市", "HYOGO"),
    ("sapporo", "札幌市", "HOKKAIDO"),
    ("sendai", "仙台市", "MIYAGI"),
    ("kitakyushu", "北九州市", "FUKUOKA"),
    ("shibuya", "渋谷区", "TOKYO"),
    ("shinjuku", "新宿区", "TOKYO"),
    ("minato", "港区", "TOKYO"),
    ("chiyoda", "千代田区", "TOKYO"),
    ("shinagawa", "品川区", "TOKYO"),
    ("meguro", "目黒区", "TOKYO"),
    ("bunkyo", "文京区", "TOKYO"),
    ("koto", "江東区", "TOKYO"),
    ("chuo", "中央区", "TOKYO"),
)

REMOTE_WORDS = ("remote", "リモート", "在宅", "テレワーク", "フルリモート")
TRACKING_PARAMS = {"gh_src", "lever-source", "lever-origin", "ref", "source", "fbclid", "gclid"}


def nfkc(value: str | None) -> str:
    return unicodedata.normalize("NFKC", value or "").strip()


def html_to_text(value: str | None) -> str:
    # Greenhouse double-escapes its HTML content.
    text = unescape(unescape(value or ""))
    text = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", text, flags=re.I | re.S)
    text = re.sub(r"<br\s*/?>|</(p|li|div|h\d)>", "\n", text, flags=re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    text = unicodedata.normalize("NFKC", text)
    lines = (re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines())
    return "\n".join(line for line in lines if line)


def excerpt(text: str) -> str | None:
    flat = re.sub(r"\s+", " ", text or "").strip()
    if not flat:
        return None
    limit = policy.DESCRIPTION_EXCERPT_CHARS
    return flat if len(flat) <= limit else flat[: limit - 1].rstrip() + "…"


def _has_word(haystack: str, word: str) -> bool:
    return re.search(rf"(?<![a-z]){re.escape(word)}(?![a-z])", haystack) is not None


@dataclass
class Location:
    prefecture: str | None
    city: str | None
    is_remote: bool


def parse_location(raw: str | None) -> Location:
    text = nfkc(raw)
    low = text.lower()
    is_remote = any(w in low for w in REMOTE_WORDS)

    prefecture = None
    best = len(text) + 1
    for code, ja, en in PREFECTURES:
        idx = text.find(ja)
        if idx < 0:
            m = re.search(rf"(?<![a-z]){en}(?![a-z])", low)
            idx = m.start() if m else -1
        if 0 <= idx < best:
            best, prefecture = idx, code

    city = None
    ja_city = re.search(r"(?:東京都|北海道|京都府|大阪府|県)([^\s,、/()・]{1,8}?[市区町村])", text)
    if ja_city and prefecture:
        city = ja_city.group(1)
    else:
        for en, ja, code in CITIES:
            if prefecture and prefecture != code:
                continue
            if code == "TOKYO" and prefecture != "TOKYO":
                continue
            if ja in text or _has_word(low, en):
                city = ja
                prefecture = prefecture or code
                break
    return Location(prefecture, city, is_remote)


def is_japan_location(signals: list[str], country: str | None = None) -> bool:
    code = nfkc(country).upper()
    if code in {"JP", "JPN", "JAPAN"}:
        return True
    blob = nfkc(" | ".join(s for s in signals if s))
    low = blob.lower()
    if "日本" in blob or _has_word(low, "japan"):
        return True
    loc = parse_location(blob)
    if loc.prefecture:
        # A foreign country code wins over an ambiguous place name.
        return not code or code in {"JP", "JPN"}
    return False


@dataclass
class Salary:
    salary_type: str | None = None
    salary_min: int | None = None
    salary_max: int | None = None
    currency: str = "JPY"


SALARY_LABELS = (
    ("annual", r"想定年収|理論年収|年収|年俸|annual salary|annual compensation|per year|yearly|\bote\b"),
    ("monthly", r"月給|月収|月額給与|月額報酬|monthly salary|per month"),
    ("daily", r"日給|日当|per day|daily wage"),
    ("hourly", r"時給|時間給|hourly|per hour"),
)
_NUM = r"\d[\d,]*(?:\.\d+)?"
_AMOUNT = rf"(?:¥|jpy\s*)?({_NUM})\s*(億|万|千|million|m(?![a-z])|k(?![a-z]))?\s*(?:円|yen|jpy)?"
_RANGE = re.compile(
    rf"{_AMOUNT}\s*(?:[~〜~\-–—]|to|から)\s*{_AMOUNT}", re.I
)
_SINGLE = re.compile(_AMOUNT, re.I)
_MULT = {"億": 100_000_000, "万": 10_000, "千": 1_000, "m": 1_000_000,
         "million": 1_000_000, "k": 1_000}


def _amount(num: str, unit: str | None) -> int:
    value = float(num.replace(",", ""))
    return int(round(value * _MULT.get((unit or "").lower(), 1)))


def parse_salary(text: str | None) -> Salary:
    body = nfkc(text).replace("〜", "~")
    for salary_type, label in SALARY_LABELS:
        for match in re.finditer(label, body, re.I):
            before = body[max(match.start() - 20, 0): match.start()].split("\n")[-1]
            if re.search(r"交通費|手当|補助|上限|allowance|stipend|commuting", before, re.I):
                continue
            if match.group(0).lower().startswith("per "):
                window = body[max(match.start() - 40, 0): match.start()].split("\n")[-1]
            else:
                window = body[match.end(): match.end() + 60].lstrip(" :：\n").split("\n")[0]
            if re.search(r"交通費|手当|allowance|stipend|commuting", window, re.I) and \
                    match.group(0).lower().startswith("per "):
                continue
            if not re.search(r"円|¥|jpy|yen|\d\s*[万億千]|\d\s*(?:m|million)\b", window, re.I):
                continue
            rng = _RANGE.search(window)
            if rng:
                n1, u1, n2, u2 = rng.groups()
                if not u1 and u2 and not _plausible(salary_type, _amount(n1, None)):
                    u1 = u2
                if not u2 and u1 and not _plausible(salary_type, _amount(n2, None)):
                    u2 = u1
                lo, hi = _amount(n1, u1), _amount(n2, u2)
                lo, hi = min(lo, hi), max(lo, hi)
                if _plausible(salary_type, lo) and _plausible(salary_type, hi):
                    return Salary(salary_type, lo, hi)
                continue
            one = _SINGLE.search(window)
            if one:
                value = _amount(*one.groups())
                if _plausible(salary_type, value):
                    return Salary(salary_type, value, None)
    return Salary()


def _plausible(salary_type: str, value: int) -> bool:
    bounds = {
        "annual": (1_000_000, 200_000_000),
        "monthly": (50_000, 20_000_000),
        "daily": (3_000, 1_000_000),
        "hourly": (800, 100_000),
    }
    lo, hi = bounds[salary_type]
    return lo <= value <= hi


def salary_from_structured(
    minimum: float | None, maximum: float | None, interval: str | None, currency: str | None
) -> Salary:
    iv = (interval or "").lower()
    mapping = (("year", "annual"), ("annual", "annual"), ("month", "monthly"),
               ("day", "daily"), ("hour", "hourly"))
    salary_type = next((t for key, t in mapping if key in iv), None)
    if not salary_type or (minimum is None and maximum is None):
        return Salary()
    try:
        lo = int(float(minimum)) if minimum is not None else None
        hi = int(float(maximum)) if maximum is not None else None
    except (TypeError, ValueError):
        return Salary()
    if (lo is not None and lo < 0) or (hi is not None and hi < 0):
        return Salary()
    if lo is not None and hi is not None and lo > hi:
        lo, hi = hi, lo
    return Salary(salary_type, lo, hi, (currency or "JPY").upper())


def parse_employment_type(*values: str | None) -> str | None:
    blob = nfkc(" ".join(v for v in values if v)).lower()
    if not blob:
        return None
    rules = (
        ("intern", ("intern", "インターン")),
        ("part_time", ("part-time", "part time", "parttime", "アルバイト", "パート", "バイト")),
        ("contract", ("contract", "契約社員", "業務委託", "派遣", "temporary", "freelance", "有期")),
        ("full_time", ("full-time", "full time", "fulltime", "正社員", "permanent", "regular")),
    )
    for kind, words in rules:
        for w in words:
            if w == "intern":
                if re.search(r"\bintern(ship)?\b", blob):
                    return kind
            elif w == "パート":
                if re.search(r"パート(?!ナー)", blob):
                    return kind
            elif w in blob:
                return kind
    return "other"


def canonical_url(url: str) -> str:
    parsed = urlparse(nfkc(url))
    query = [
        (k, v)
        for k, v in parse_qsl(parsed.query, keep_blank_values=True)
        if not k.lower().startswith("utm_") and k.lower() not in TRACKING_PARAMS
    ]
    path = parsed.path.rstrip("/") or "/"
    return urlunparse(
        (parsed.scheme.lower(), parsed.netloc.lower(), path, "", urlencode(sorted(query)), "")
    )


def is_https(url: str | None) -> bool:
    parsed = urlparse(url or "")
    return (url or "").startswith("https://") and bool(parsed.hostname)


def content_hash(row: dict) -> str:
    keys = ("title", "company_name", "location_raw", "prefecture", "city", "is_remote",
            "salary_type", "salary_min", "salary_max", "salary_currency",
            "employment_type", "description", "apply_url", "canonical_url", "valid_through")
    payload = json.dumps({k: row.get(k) for k in keys}, ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()
