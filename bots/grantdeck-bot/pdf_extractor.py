"""Extract Japanese 公募要領 sections from PDF bytes via PyMuPDF."""

from __future__ import annotations

import re
from dataclasses import dataclass

try:
    import fitz  # PyMuPDF
except ImportError:  # pragma: no cover
    fitz = None


SECTION_PATTERNS = {
    "eligibility": re.compile(r"(応募資格|対象者|対象事業者|除外)"),
    "amount": re.compile(r"(補助率|上限額|補助上限|交付額)"),
    "period": re.compile(r"(公募期間|応募期間|受付期間|締切)"),
}


@dataclass
class ExtractedSections:
    eligibility_quote_ja: str | None
    deadline_quote_ja: str | None
    amount_quote_ja: str | None
    raw_preview: str


def _slice_around(text: str, matcher: re.Pattern[str], radius: int = 220) -> str | None:
    match = matcher.search(text)
    if not match:
        return None
    start = max(0, match.start() - 40)
    end = min(len(text), match.end() + radius)
    snippet = text[start:end].strip()
    snippet = re.sub(r"\s+", " ", snippet)
    return snippet[:480] if snippet else None


def extract_koubo_sections(pdf_bytes: bytes) -> ExtractedSections:
    if fitz is None:
        raise RuntimeError("PyMuPDF (fitz) is not installed")

    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    pages: list[str] = []
    for page in doc:
        pages.append(page.get_text("text"))
    doc.close()
    text = "\n".join(pages)

    return ExtractedSections(
        eligibility_quote_ja=_slice_around(text, SECTION_PATTERNS["eligibility"]),
        deadline_quote_ja=_slice_around(text, SECTION_PATTERNS["period"]),
        amount_quote_ja=_slice_around(text, SECTION_PATTERNS["amount"]),
        raw_preview=text[:1200],
    )
