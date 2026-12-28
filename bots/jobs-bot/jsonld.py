"""Discover and parse schema.org JobPosting JSON-LD on company career pages."""

from __future__ import annotations

import ipaddress
import json
import re
import xml.etree.ElementTree as ET
from datetime import datetime, time, timedelta, timezone
from html import unescape
from html.parser import HTMLParser
from typing import Any
from urllib.parse import parse_qsl, urljoin, urlparse

import normalize as nz
import policy

JST = timezone(timedelta(hours=9))
JOB_PATH_HINT = re.compile(r"/(jobs?|careers?|recruit(ing|ment)?|positions?|openings?|postings?|v1)/", re.I)
SKIP_SEGMENTS = {"apply", "login", "search", "category", "categories", "page", "privacy", "entry"}
SKIP_EXT = re.compile(r"\.(pdf|png|jpe?g|gif|svg|webp|css|js|xml|zip|ico)$", re.I)
EMPLOYMENT = {
    "FULL_TIME": "full_time",
    "PART_TIME": "part_time",
    "CONTRACTOR": "contract",
    "CONTRACT": "contract",
    "TEMPORARY": "contract",
    "INTERN": "intern",
    "INTERNSHIP": "intern",
}


def validate_target(url: str) -> str:
    parsed = urlparse(url or "")
    host = (parsed.hostname or "").lower()
    if not nz.is_https(url) or parsed.username or parsed.password or parsed.port not in (None, 443):
        raise ValueError("invalid_url")
    if "." not in host or host.endswith((".local", ".internal", ".localhost")):
        raise ValueError("invalid_url")
    try:
        ipaddress.ip_address(host)
    except ValueError:
        pass
    else:
        raise ValueError("invalid_url")
    if policy.is_blocked_portal(url):
        raise ValueError("blocked_portal")
    return url


def decode_body(body: bytes) -> str:
    head = body[:2048].decode("ascii", errors="ignore")
    match = re.search(r"(?:charset|encoding)=[\"']?([\w-]+)", head, re.I)
    encoding = match.group(1) if match else "utf-8"
    try:
        return body.decode(encoding, errors="replace")
    except LookupError:
        return body.decode("utf-8", errors="replace")


class _Page(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.blocks: list[str] = []
        self.links: list[str] = []
        self.next_link: str | None = None
        self._buf: list[str] | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        a = {k: v or "" for k, v in attrs}
        if tag == "script" and a.get("type", "").strip().lower() == "application/ld+json":
            self._buf = []
        elif tag in ("a", "link") and a.get("href"):
            if "next" in a.get("rel", "").lower().split():
                self.next_link = a["href"]
            if tag == "a":
                self.links.append(a["href"])

    def handle_data(self, data: str) -> None:
        if self._buf is not None:
            self._buf.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag == "script" and self._buf is not None:
            self.blocks.append("".join(self._buf))
            self._buf = None


def parse_page(html: str) -> _Page:
    page = _Page()
    page.feed(html)
    page.close()
    return page


def _types(node: dict[str, Any]) -> set[str]:
    value = node.get("@type")
    values = value if isinstance(value, list) else [value]
    return {str(v).rsplit("/", 1)[-1] for v in values if v}


def _walk(node: Any, depth: int = 0):
    if depth > 8:
        return
    if isinstance(node, list):
        for item in node:
            yield from _walk(item, depth + 1)
    elif isinstance(node, dict):
        yield node
        for key in ("@graph", "mainEntity", "itemListElement", "item", "hasPart"):
            if key in node:
                yield from _walk(node[key], depth + 1)


def _load_json(block: str) -> Any:
    text = block.strip()
    text = re.sub(r"^(<!--|//<!\[CDATA\[|<!\[CDATA\[)|(-->|//\]\]>|\]\]>)$", "", text).strip()
    try:
        return json.loads(text, strict=False)
    except json.JSONDecodeError:
        return None


def jsonld_nodes(page: _Page) -> list[dict[str, Any]]:
    return [node for block in page.blocks for node in _walk(_load_json(block))]


def job_postings(page: _Page) -> list[dict[str, Any]]:
    return [n for n in jsonld_nodes(page) if "JobPosting" in _types(n)]


def is_sitemap(url: str) -> bool:
    path = urlparse(url).path.lower()
    return path.endswith(".xml") or "sitemap" in path


def parse_sitemap(body: bytes) -> tuple[list[str], list[str]]:
    """Return (page URLs, child sitemap URLs)."""
    if b"<!DOCTYPE" in body[:4096].upper() or b"<!ENTITY" in body.upper():
        raise ValueError("invalid_sitemap")
    try:
        root = ET.fromstring(body)
    except ET.ParseError as exc:
        raise ValueError("invalid_sitemap") from exc
    kind = root.tag.rsplit("}", 1)[-1]
    if kind not in ("urlset", "sitemapindex"):
        raise ValueError("invalid_sitemap")
    locs = [
        (el.text or "").strip()
        for entry in root
        for el in entry
        if el.tag.rsplit("}", 1)[-1] == "loc" and (el.text or "").strip()
    ]
    return ([], locs) if kind == "sitemapindex" else (locs, [])


def _same_host(a: str, b: str) -> bool:
    return (urlparse(a).hostname or "").lower() == (urlparse(b).hostname or "").lower()


def _clean(base: str, href: str) -> str | None:
    url = urljoin(base, href.strip()).split("#", 1)[0]
    if not nz.is_https(url) or not _same_host(base, url) or policy.is_blocked_portal(url):
        return None
    return url


def _dedupe(urls: list[str]) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for url in urls:
        key = nz.canonical_url(url)
        if key not in seen:
            seen.add(key)
            out.append(url)
    return out


def _pattern(pattern: str | None) -> re.Pattern[str] | None:
    if not pattern:
        return None
    try:
        return re.compile(pattern)
    except re.error as exc:
        raise ValueError("invalid_url_pattern") from exc


def sitemap_job_urls(base: str, locs: list[str], pattern: str | None = None) -> list[str]:
    rx = _pattern(pattern)
    out = []
    for loc in locs:
        url = _clean(base, loc)
        if not url:
            continue
        path = urlparse(url).path
        if rx.search(url) if rx else (JOB_PATH_HINT.search(path) and not SKIP_EXT.search(path)):
            out.append(url)
    return _dedupe(out)


def child_sitemaps(base: str, locs: list[str]) -> list[str]:
    urls = [u for u in (_clean(base, loc) for loc in locs) if u and not u.endswith(".gz")]
    hinted = [u for u in urls if re.search(r"job|career|recruit|position|opening|posting", u, re.I)]
    return (hinted or urls)[:5]


def listing_job_urls(base: str, page: _Page, pattern: str | None = None) -> list[str]:
    rx = _pattern(pattern)
    prefix = urlparse(base).path.rstrip("/") + "/"
    hrefs = list(page.links)
    for node in jsonld_nodes(page):
        if "ListItem" in _types(node):
            item = node.get("url") or node.get("item")
            if isinstance(item, dict):
                item = item.get("url") or item.get("@id")
            if isinstance(item, str):
                hrefs.append(item)
    out = []
    for href in hrefs:
        url = _clean(base, href)
        if not url:
            continue
        if rx:
            if rx.search(url):
                out.append(url)
            continue
        parsed = urlparse(url)
        if not parsed.path.startswith(prefix) or parsed.query:
            continue
        rest = parsed.path[len(prefix):].strip("/")
        if rest and "/" not in rest and rest.lower() not in SKIP_SEGMENTS and not SKIP_EXT.search(rest):
            out.append(url)
    return _dedupe(out)


def next_listing_url(base: str, page: _Page) -> str | None:
    current = urlparse(base)
    if page.next_link:
        url = _clean(base, page.next_link)
        if url and urlparse(url).path.rstrip("/") == current.path.rstrip("/"):
            return url
    number = int(dict(parse_qsl(current.query)).get("page", "1") or 1)
    for href in page.links:
        url = _clean(base, href)
        if not url:
            continue
        parsed = urlparse(url)
        if parsed.path.rstrip("/") == current.path.rstrip("/") and \
                parse_qsl(parsed.query) == [("page", str(number + 1))]:
            return url
    return None


def _list(value: Any) -> list[Any]:
    if value is None:
        return []
    return value if isinstance(value, list) else [value]


def _text(value: Any) -> str:
    if isinstance(value, dict):
        value = value.get("name") or value.get("@value") or value.get("value") or ""
    if isinstance(value, (int, float)):
        return str(value)
    return nz.nfkc(unescape(value)) if isinstance(value, str) else ""


def parse_valid_through(value: Any) -> datetime | None:
    raw = _text(value)
    if not raw:
        return None
    try:
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", raw):
            day = datetime.fromisoformat(raw).date()
            return datetime.combine(day, time(23, 59, 59), JST).astimezone(timezone.utc)
        parsed = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=JST)
    return parsed.astimezone(timezone.utc)


def _location(place: Any) -> tuple[str, str, str, str]:
    """Return (raw, country, region, locality)."""
    if isinstance(place, str):
        return _text(place), "", "", ""
    if not isinstance(place, dict):
        return "", "", "", ""
    addr = place.get("address", place)
    if isinstance(addr, str):
        return _text(addr), "", "", ""
    if not isinstance(addr, dict):
        return _text(place.get("name")), "", "", ""
    region = _text(addr.get("addressRegion"))
    locality = _text(addr.get("addressLocality"))
    street = _text(addr.get("streetAddress"))
    country = _text(addr.get("addressCountry"))
    parts = [p for p in (region, locality, street) if p]
    sep = "" if any(re.search(r"[ぁ-んァ-ン一-龥]", p) for p in parts) else ", "
    raw = sep.join(parts) or _text(place.get("name"))
    return raw, country, region, locality


def _is_japan(source: dict[str, Any], raw: str, country: str) -> bool:
    code = country.upper()
    if code in {"JP", "JPN", "JAPAN", "日本", "日本国"}:
        return True
    if code:
        return False
    if nz.is_japan_location([raw]):
        return True
    return bool(source.get("assume_japan"))


def _salary(posting: dict[str, Any], text: str) -> nz.Salary:
    base = posting.get("baseSalary") or posting.get("estimatedSalary")
    base = _list(base)[0] if _list(base) else None
    if isinstance(base, dict):
        value = base.get("value")
        currency = _text(base.get("currency") or base.get("salaryCurrency")) or "JPY"
        if isinstance(value, dict):
            lo = value.get("minValue", value.get("value"))
            hi = value.get("maxValue")
            unit = _text(value.get("unitText") or base.get("unitText"))
        else:
            lo, hi, unit = value, None, _text(base.get("unitText"))
        lo = lo if lo not in (0, "0", "") else None
        hi = hi if hi not in (0, "0", "") else None
        salary = nz.salary_from_structured(lo, hi, unit, currency)
        if salary.salary_type:
            return salary
    return nz.parse_salary(text)


def _employment(posting: dict[str, Any], title: str) -> str | None:
    values = [_text(v) for v in _list(posting.get("employmentType")) if _text(v)]
    for v in values:
        mapped = EMPLOYMENT.get(v.upper().replace("-", "_").replace(" ", "_"))
        if mapped:
            return mapped
    if values:
        return nz.parse_employment_type(*values)
    guessed = nz.parse_employment_type(title)
    return guessed if guessed != "other" else None


def normalize_posting(source: dict[str, Any], page_url: str, posting: dict[str, Any],
                      now: datetime, index: int = 0) -> dict[str, Any] | None:
    title = _text(posting.get("title") or posting.get("name"))
    if not title:
        return None

    places = [_location(p) for p in _list(posting.get("jobLocation"))]
    remote = any(_text(v).upper() == "TELECOMMUTE" for v in _list(posting.get("jobLocationType")))
    applicants = [_text(a) for a in _list(posting.get("applicantLocationRequirements"))]
    japan = [p for p in places if _is_japan(source, p[0], p[1])]
    if not japan:
        if places or not (any(nz.is_japan_location([a], a) for a in applicants)
                          or (not applicants and source.get("assume_japan"))):
            return None
        japan = [("", "JP", "", "")]

    raw, _, region, locality = japan[0]
    loc = nz.parse_location(region or raw)
    if not loc.prefecture:
        loc = nz.parse_location(raw)
    city = locality or loc.city or nz.parse_location(raw).city

    text = nz.html_to_text(posting.get("description") if isinstance(posting.get("description"), str) else "")
    salary = _salary(posting, text)
    valid = parse_valid_through(posting.get("validThrough"))
    # Some platforms emit a rolling placeholder years ahead instead of a deadline.
    if valid and valid - now > timedelta(days=730):
        valid = None

    canonical = nz.canonical_url(page_url)
    apply_url = page_url
    declared = posting.get("url")
    if index > 0:
        own = _clean(page_url, declared) if isinstance(declared, str) else None
        if own and nz.canonical_url(own) != canonical:
            apply_url, canonical = own, nz.canonical_url(own)
        else:
            canonical = f"{canonical}#job-{index}"
    parsed = urlparse(canonical)
    external_id = f"{parsed.hostname}:{parsed.path}" + (f"?{parsed.query}" if parsed.query else "") \
        + (f"#{parsed.fragment}" if parsed.fragment else "")

    org = _list(posting.get("hiringOrganization"))
    company = _text(org[0]) if org else ""
    row = {
        "source_id": source.get("id"),
        "source_type": "json_ld",
        "external_id": external_id,
        "canonical_url": canonical,
        "company_name": (company or nz.nfkc(source["company_name"]))[:200],
        "title": title[:300],
        "location_raw": "; ".join(p[0] for p in japan if p[0])[:300] or None,
        "prefecture": loc.prefecture,
        "city": city or None,
        "is_remote": remote or loc.is_remote,
        "salary_type": salary.salary_type,
        "salary_min": salary.salary_min,
        "salary_max": salary.salary_max,
        "salary_currency": salary.currency,
        "employment_type": _employment(posting, title),
        "description": nz.excerpt(text),
        "apply_url": apply_url,
        "valid_through": valid.isoformat() if valid else None,
        "is_active": not (valid and valid < now),
    }
    row["content_hash"] = nz.content_hash(row)
    return row
