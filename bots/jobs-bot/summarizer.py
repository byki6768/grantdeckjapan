"""Optional EN/KO summary interface. Disabled by default."""

from __future__ import annotations

from typing import Protocol

import policy


class Summarizer(Protocol):
    def summarize(self, job: dict) -> tuple[str | None, str | None]:
        """Return (summary_en, summary_ko)."""


class NullSummarizer:
    def summarize(self, job: dict) -> tuple[str | None, str | None]:
        return None, None


def attach_summaries(
    jobs: list[dict],
    summarizer: Summarizer | None = None,
    limit: int = policy.MAX_SUMMARIES_PER_RUN,
) -> None:
    if summarizer is None or isinstance(summarizer, NullSummarizer):
        return
    for job in jobs[: max(min(limit, policy.MAX_SUMMARIES_PER_RUN), 0)]:
        try:
            en, ko = summarizer.summarize(job)
        except Exception:  # noqa: BLE001 - summaries are best-effort
            return
        if en:
            job["summary_en"] = en[:400]
        if ko:
            job["summary_ko"] = ko[:400]
