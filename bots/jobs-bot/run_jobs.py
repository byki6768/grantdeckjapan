"""Combined entry point for ATS and JSON-LD collection under one shared budget."""

from __future__ import annotations

import argparse
import json
import sys

import httpx

import policy
import run_ats
from fetcher import JobsFetcher
from store import MemoryStore, SupabaseStore

JSONLD_SAMPLES = run_ats.HERE / "sample_jsonld_sources.json"


def load_all_samples() -> list[dict]:
    return run_ats.load_sample_sources() + run_ats.load_sample_sources(JSONLD_SAMPLES)


def fixture_fetcher() -> JobsFetcher:
    """Serve bundled fixtures for every source type; makes no network requests."""
    data = json.loads(run_ats.FIXTURES.read_text(encoding="utf-8"))
    fixture = data["json_ld"]

    def handler(req: httpx.Request) -> httpx.Response:
        path = req.url.path
        if path == "/robots.txt":
            return httpx.Response(404)
        if req.url.host == policy.ATS_HOSTS["greenhouse"]:
            return httpx.Response(200, json=data["greenhouse"])
        if req.url.host == policy.ATS_HOSTS["lever"]:
            return httpx.Response(200, json=data["lever"])
        if path == "/careers":
            links = "".join(f'<a href="/careers/{k}">job</a>' for k in fixture)
            return httpx.Response(200, text=f"<html><body>{links}</body></html>")
        posting = fixture.get(path.rsplit("/", 1)[-1])
        if posting is None:
            return httpx.Response(404)
        block = json.dumps(posting, ensure_ascii=False)
        return httpx.Response(200, text=f'<script type="application/ld+json">{block}</script>')

    return JobsFetcher(transport=httpx.MockTransport(handler), sleep=lambda _s: None)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Low-rate Japan jobs collector (ATS + JSON-LD)")
    parser.add_argument("--dry-run", action="store_true",
                        help="Run offline against bundled fixtures and keep results in memory")
    parser.add_argument("--live-jsonld-sample", action="store_true",
                        help="Visit one real JSON-LD sample (rate-limited) and keep results in memory")
    parser.add_argument("--seed", action="store_true", help="Insert sample sources if missing")
    parser.add_argument("--only", choices=("ats", "json_ld"), help="Limit to one collector")
    args = parser.parse_args(argv)
    print(f"[jobs] policy: {policy.policy_summary()}")

    if args.dry_run or args.live_jsonld_sample:
        mem = MemoryStore()
        if args.live_jsonld_sample:
            mem.seed_sources(run_ats.load_sample_sources(JSONLD_SAMPLES)[:1], policy.utc_now())
            code = run_ats.run(mem, source_types=("json_ld",))
        else:
            mem.seed_sources([
                run_ats.load_sample_sources()[0],
                {"company_name": "Example", "source_type": "json_ld",
                 "target_identifier": "https://careers.example.co.jp/careers"},
            ], policy.utc_now())
            fetcher = fixture_fetcher()
            try:
                code = run_ats.run(mem, fetcher, source_types=policy.SOURCE_TYPES)
            finally:
                fetcher.close()
        for job in list(mem.jobs.values())[:10]:
            print(f"  - {job['title']} | {job['prefecture']} | {job['salary_type']} "
                  f"{job['salary_min']} | {job['employment_type']} | {job['apply_url']}")
        return code

    store = SupabaseStore.from_env()
    if store is None:
        print("[jobs] missing Supabase env; skipping")
        return 0
    if args.seed:
        store.seed_sources(load_all_samples(), policy.utc_now())
    types = {"ats": tuple(policy.ATS_HOSTS), "json_ld": ("json_ld",)}.get(args.only, policy.SOURCE_TYPES)
    return run_ats.run(store, source_types=types)


if __name__ == "__main__":
    sys.exit(main())
