"""NFKC-based URL / title deduplication for grant records."""

from __future__ import annotations

import hashlib
import re
import unicodedata


def nfkc(value: str) -> str:
    return unicodedata.normalize("NFKC", value or "").strip()


def normalize_url(url: str) -> str:
    cleaned = nfkc(url).lower().rstrip("/")
    cleaned = re.sub(r"[?#].*$", "", cleaned)
    return cleaned


def source_url_hash(url: str) -> str:
    return hashlib.sha256(normalize_url(url).encode("utf-8")).hexdigest()


def title_key(title: str) -> str:
    value = nfkc(title).lower()
    value = re.sub(r"\s+", " ", value)
    return value
