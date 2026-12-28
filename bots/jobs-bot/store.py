"""Persistence for the jobs pipeline (Supabase and in-memory dry-run)."""

from __future__ import annotations

import os
import uuid
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

import policy


def load_credentials() -> tuple[str, str] | None:
    from dotenv import load_dotenv

    load_dotenv()
    local = Path(__file__).resolve().parents[2] / ".env.local"
    if local.is_file():
        load_dotenv(local, override=False)
    url = (os.environ.get("NEXT_PUBLIC_SUPABASE_URL") or os.environ.get("SUPABASE_URL") or "").strip()
    key = (os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or "").strip()
    return (url, key) if url and key else None


class MemoryStore:
    """Dry-run / test store with the same contract as SupabaseStore."""

    def __init__(self) -> None:
        self.sources: dict[str, dict[str, Any]] = {}
        self.jobs: dict[tuple[str, str], dict[str, Any]] = {}
        self.logs: list[dict[str, Any]] = []

    def seed_sources(self, sources: list[dict[str, Any]], now: datetime) -> None:
        known = {(s["source_type"], s["target_identifier"]) for s in self.sources.values()}
        for src in sources:
            if (src["source_type"], src["target_identifier"]) in known:
                continue
            sid = str(uuid.uuid4())
            self.sources[sid] = {
                "is_active": True, "assume_japan": False, "crawl_interval_hours": 24,
                "next_crawl_at": now.isoformat(), "fail_count_day": 0, **src, "id": sid,
            }

    def due_sources(self, now: datetime, limit: int,
                    source_types: tuple[str, ...] = tuple(policy.ATS_HOSTS)) -> list[dict[str, Any]]:
        due = [
            s for s in self.sources.values()
            if s["is_active"] and s["source_type"] in source_types
            and policy.parse_ts(s["next_crawl_at"]) <= now
        ]
        return [dict(s) for s in sorted(due, key=lambda s: s["next_crawl_at"])[:limit]]

    def claim_source(self, source_id: str, expected: str, until: datetime) -> bool:
        src = self.sources[source_id]
        if src["next_crawl_at"] != expected:
            return False
        src["next_crawl_at"] = until.isoformat()
        return True

    def update_source(self, source_id: str, patch: dict[str, Any]) -> None:
        self.sources[source_id].update(patch)

    def active_jobs(self, source_id: str) -> list[dict[str, Any]]:
        return [j for j in self.jobs.values() if j["source_id"] == source_id and j["is_active"]]

    def upsert_jobs(self, rows: list[dict[str, Any]]) -> int:
        for row in rows:
            key = (row["source_type"], row["external_id"])
            clash = next((k for k, j in self.jobs.items()
                          if j["canonical_url"] == row["canonical_url"] and k != key), None)
            if clash and key in self.jobs:
                self.jobs[key]["is_active"] = False
            target = clash or key
            merged = {**self.jobs.get(target, {}), **row}
            merged["source_type"], merged["external_id"] = target
            self.jobs[target] = merged
        return len(rows)

    def deactivate(self, source_id: str, canonical_urls: list[str], now: datetime) -> int:
        count = 0
        for job in self.active_jobs(source_id):
            if job["canonical_url"] in canonical_urls:
                job.update(is_active=False, updated_at=now.isoformat())
                count += 1
        return count

    def touch(self, source_id: str, now: datetime) -> None:
        for job in self.active_jobs(source_id):
            job["last_seen_at"] = now.isoformat()

    def log(self, entry: dict[str, Any]) -> None:
        self.logs.append(entry)

    def recent_logs(self, since: datetime) -> list[dict[str, Any]]:
        return [e for e in self.logs if policy.parse_ts(e["executed_at"]) >= since]

    def expire(self, now: datetime) -> int:
        count = 0
        for job in self.jobs.values():
            valid = policy.parse_ts(job.get("valid_through"))
            if job["is_active"] and valid and valid < now:
                job.update(is_active=False, updated_at=now.isoformat())
                count += 1
        return count

    def cleanup(self, now: datetime) -> None:
        cutoff = now - timedelta(days=policy.RETENTION_DAYS)
        self.jobs = {
            k: j for k, j in self.jobs.items()
            if j["is_active"] or policy.parse_ts(j.get("updated_at")) > cutoff
        }
        self.logs = self.recent_logs(cutoff)


class SupabaseStore:
    def __init__(self, client: Any) -> None:
        self.db = client

    @classmethod
    def from_env(cls) -> "SupabaseStore | None":
        creds = load_credentials()
        if not creds:
            return None
        from supabase import create_client

        return cls(create_client(*creds))

    def seed_sources(self, sources: list[dict[str, Any]], now: datetime) -> None:
        # Insert only; never overwrite schedules or manual deactivations.
        self.db.table("job_crawl_sources").upsert(
            sources, on_conflict="source_type,target_identifier", ignore_duplicates=True
        ).execute()

    def due_sources(self, now: datetime, limit: int,
                    source_types: tuple[str, ...] = tuple(policy.ATS_HOSTS)) -> list[dict[str, Any]]:
        return (
            self.db.table("job_crawl_sources").select("*")
            .eq("is_active", True)
            .in_("source_type", list(source_types))
            .lte("next_crawl_at", now.isoformat())
            .order("next_crawl_at")
            .limit(limit)
            .execute().data or []
        )

    def claim_source(self, source_id: str, expected: str, until: datetime) -> bool:
        # Compare-and-set so two overlapping runs cannot fetch the same source.
        claimed = (
            self.db.table("job_crawl_sources").update({"next_crawl_at": until.isoformat()})
            .eq("id", source_id).eq("next_crawl_at", expected).execute().data
        )
        return bool(claimed)

    def update_source(self, source_id: str, patch: dict[str, Any]) -> None:
        self.db.table("job_crawl_sources").update(patch).eq("id", source_id).execute()

    def active_jobs(self, source_id: str) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        start = 0
        while True:
            page = (
                self.db.table("jobs").select("external_id,canonical_url,content_hash")
                .eq("source_id", source_id).eq("is_active", True)
                .order("external_id").range(start, start + 999).execute().data or []
            )
            out += page
            if len(page) < 1000:
                return out
            start += 1000

    def upsert_jobs(self, rows: list[dict[str, Any]]) -> int:
        for i in range(0, len(rows), 50):
            chunk = rows[i:i + 50]
            existing = (
                self.db.table("jobs").select("source_type,external_id,canonical_url")
                .in_("canonical_url", [r["canonical_url"] for r in chunk]).execute().data or []
            )
            by_url = {e["canonical_url"]: e for e in existing}
            batch = []
            for row in chunk:
                clash = by_url.get(row["canonical_url"])
                if clash and (clash["source_type"], clash["external_id"]) != (
                    row["source_type"], row["external_id"]
                ):
                    # If this posting also has its own row, retire that duplicate.
                    (
                        self.db.table("jobs")
                        .update({"is_active": False, "updated_at": row.get("updated_at")
                                 or policy.utc_now().isoformat()})
                        .eq("source_type", row["source_type"])
                        .eq("external_id", row["external_id"]).execute()
                    )
                    row = {**row, "source_type": clash["source_type"],
                           "external_id": clash["external_id"]}
                batch.append(row)
            # Group by key set so optional summary columns are not nulled out.
            groups: dict[tuple[str, ...], list[dict[str, Any]]] = {}
            for row in batch:
                groups.setdefault(tuple(sorted(row)), []).append(row)
            for group in groups.values():
                self.db.table("jobs").upsert(group, on_conflict="source_type,external_id").execute()
        return len(rows)

    def deactivate(self, source_id: str, canonical_urls: list[str], now: datetime) -> int:
        for i in range(0, len(canonical_urls), 50):
            (
                self.db.table("jobs")
                .update({"is_active": False, "updated_at": now.isoformat()})
                .eq("source_id", source_id)
                .in_("canonical_url", canonical_urls[i:i + 50])
                .execute()
            )
        return len(canonical_urls)

    def touch(self, source_id: str, now: datetime) -> None:
        (
            self.db.table("jobs").update({"last_seen_at": now.isoformat()})
            .eq("source_id", source_id).eq("is_active", True).execute()
        )

    def log(self, entry: dict[str, Any]) -> None:
        self.db.table("job_crawl_logs").insert(entry).execute()

    def recent_logs(self, since: datetime) -> list[dict[str, Any]]:
        return (
            self.db.table("job_crawl_logs").select("request_count,executed_at,error_message")
            .gte("executed_at", since.isoformat()).execute().data or []
        )

    def expire(self, now: datetime) -> int:
        stamp = now.isoformat()
        rows = (
            self.db.table("jobs").update({"is_active": False, "updated_at": stamp})
            .eq("is_active", True).lt("valid_through", stamp).execute().data or []
        )
        return len(rows)

    def cleanup(self, now: datetime) -> None:
        cutoff = (now - timedelta(days=policy.RETENTION_DAYS)).isoformat()
        self.db.table("jobs").delete().eq("is_active", False).lt("updated_at", cutoff).execute()
        self.db.table("job_crawl_logs").delete().lt("executed_at", cutoff).execute()
