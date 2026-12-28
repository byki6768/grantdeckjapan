"""Greenhouse and Lever public job board adapters."""

from __future__ import annotations

import json
import re
from typing import Any
from urllib.parse import quote

import normalize as nz
import policy

TOKEN_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$")


class PayloadError(ValueError):
    pass


def board_url(source_type: str, token: str) -> str:
    if not TOKEN_RE.match(token or ""):
        raise ValueError("invalid_board_token")
    safe = quote(token, safe="")
    host = policy.ATS_HOSTS.get(source_type)
    if source_type == "greenhouse":
        return f"https://{host}/v1/boards/{safe}/jobs?content=true"
    if source_type == "lever":
        return f"https://{host}/v0/postings/{safe}?mode=json"
    raise ValueError("unsupported_source_type")


def decode_payload(source_type: str, body: bytes) -> list[dict[str, Any]]:
    try:
        data = json.loads(body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise PayloadError("invalid_json") from exc
    if source_type == "greenhouse":
        data = data.get("jobs") if isinstance(data, dict) else None
    if not isinstance(data, list) or not all(isinstance(item, dict) for item in data):
        raise PayloadError("unexpected_payload")
    return data


def _strings(value: Any) -> list[str]:
    if value is None:
        return []
    if isinstance(value, str):
        return [value]
    if isinstance(value, list):
        return [s for item in value for s in _strings(item)]
    if isinstance(value, dict):
        return [s for item in value.values() for s in _strings(item)]
    return []


def _row(
    source: dict[str, Any],
    *,
    posting_id: Any,
    title: str,
    location_raw: str,
    location_signals: list[str],
    text: str,
    salary: nz.Salary,
    employment: str | None,
    apply_url: str,
    canonical: str,
    remote: bool = False,
) -> dict[str, Any] | None:
    title = nz.nfkc(title)
    if posting_id in (None, "") or not title or not nz.is_https(apply_url):
        return None
    if policy.is_blocked_portal(apply_url):
        return None
    loc = nz.parse_location(location_raw)
    if not loc.prefecture:
        fallback = nz.parse_location(" | ".join(location_signals))
        loc = nz.Location(fallback.prefecture, loc.city or fallback.city, loc.is_remote)
    row = {
        "source_id": source.get("id"),
        "source_type": source["source_type"],
        "external_id": f"{source['target_identifier']}:{posting_id}",
        "canonical_url": nz.canonical_url(canonical),
        "company_name": nz.nfkc(source["company_name"]),
        "title": title[:300],
        "location_raw": nz.nfkc(location_raw)[:300] or None,
        "prefecture": loc.prefecture,
        "city": loc.city,
        "is_remote": loc.is_remote or remote,
        "salary_type": salary.salary_type,
        "salary_min": salary.salary_min,
        "salary_max": salary.salary_max,
        "salary_currency": salary.currency,
        "employment_type": employment,
        "description": nz.excerpt(text),
        "apply_url": apply_url,
        "valid_through": None,
        "is_active": True,
    }
    row["content_hash"] = nz.content_hash(row)
    return row


_AMBIGUOUS = re.compile(
    r"^(?:|hybrid|remote|on-?site|office|flexible|ハイブリッド|リモート|在宅|出社|勤務地)$", re.I
)


def _in_japan(source: dict[str, Any], signals: list[str], country: str | None = None) -> bool:
    if nz.is_japan_location(signals, country):
        return True
    if not source.get("assume_japan"):
        return False
    # assume_japan only fills in vague locations; explicit foreign ones stay out.
    if country and nz.nfkc(country).upper() not in {"JP", "JPN", "JAPAN"}:
        return False
    primary = nz.nfkc(signals[0] if signals else "")
    return bool(_AMBIGUOUS.match(primary))


def _greenhouse(source: dict[str, Any], item: dict[str, Any]) -> dict[str, Any] | None:
    location_raw = (item.get("location") or {}).get("name") or ""
    offices = [
        s
        for office in item.get("offices") or []
        for s in (office.get("name"), office.get("location"))
        if s
    ]
    meta_location: list[str] = []
    meta_employment: list[str] = []
    for meta in item.get("metadata") or []:
        name = str(meta.get("name") or "").lower()
        values = _strings(meta.get("value"))
        if any(k in name for k in ("location", "country", "office", "region", "勤務地")):
            meta_location += values
        if any(k in name for k in ("employment", "commitment", "雇用")):
            meta_employment += values

    signals = [location_raw, *offices, *meta_location]
    if not _in_japan(source, signals):
        return None

    text = nz.html_to_text(item.get("content"))
    url = item.get("absolute_url") or ""
    title = item.get("title") or ""
    employment = nz.parse_employment_type(*meta_employment)
    if employment is None:
        guessed = nz.parse_employment_type(title)
        employment = guessed if guessed != "other" else None
    return _row(
        source,
        posting_id=item.get("id"),
        title=title,
        location_raw=location_raw,
        location_signals=signals,
        text=text,
        salary=nz.parse_salary(text),
        employment=employment,
        apply_url=url,
        canonical=url,
    )


def _lever(source: dict[str, Any], item: dict[str, Any]) -> dict[str, Any] | None:
    cats = item.get("categories") or {}
    location_raw = cats.get("location") or ""
    signals = [location_raw, *_strings(cats.get("allLocations"))]
    country = item.get("country")
    if not _in_japan(source, signals, country):
        return None

    parts = [item.get("descriptionPlain") or nz.html_to_text(item.get("description"))]
    for block in item.get("lists") or []:
        parts.append(nz.html_to_text(block.get("content")))
    parts.append(item.get("additionalPlain") or nz.html_to_text(item.get("additional")))
    parts.append(item.get("salaryDescriptionPlain") or "")
    text = nz.nfkc("\n".join(p for p in parts if p))

    rng = item.get("salaryRange") or {}
    salary = nz.salary_from_structured(
        rng.get("min"), rng.get("max"), rng.get("interval"), rng.get("currency")
    )
    if not salary.salary_type:
        salary = nz.parse_salary(text)

    hosted = item.get("hostedUrl") or item.get("applyUrl") or ""
    apply = item.get("applyUrl") or hosted
    return _row(
        source,
        posting_id=item.get("id"),
        title=item.get("text") or "",
        location_raw=location_raw,
        location_signals=signals,
        text=text,
        salary=salary,
        employment=nz.parse_employment_type(cats.get("commitment")),
        apply_url=apply,
        canonical=hosted,
        remote=(item.get("workplaceType") or "").lower() == "remote",
    )


def normalize_board(source: dict[str, Any], items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    adapter = {"greenhouse": _greenhouse, "lever": _lever}[source["source_type"]]
    rows: dict[str, dict[str, Any]] = {}
    seen_urls: set[str] = set()
    for item in items:
        try:
            row = adapter(source, item)
        except (AttributeError, TypeError, ValueError) as exc:
            # Fail the whole board so a schema change cannot deactivate jobs.
            raise PayloadError("unexpected_posting") from exc
        if row and row["external_id"] not in rows and row["canonical_url"] not in seen_urls:
            rows[row["external_id"]] = row
            seen_urls.add(row["canonical_url"])
    return list(rows.values())
