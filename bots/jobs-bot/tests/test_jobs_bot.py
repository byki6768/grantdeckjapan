"""Offline tests: no network access."""

from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import ats  # noqa: E402
import normalize as nz  # noqa: E402
import policy  # noqa: E402
import run_ats  # noqa: E402
from fetcher import BudgetExhausted, JobsFetcher  # noqa: E402
from store import MemoryStore  # noqa: E402

GH = {"id": "s1", "company_name": "Acme", "source_type": "greenhouse", "target_identifier": "acme"}
LV = {"id": "s2", "company_name": "Beta", "source_type": "lever", "target_identifier": "beta"}


def gh_job(i: int, loc: str = "Tokyo, Japan") -> dict:
    return {
        "id": i, "title": f"Engineer {i}", "location": {"name": loc},
        "absolute_url": f"https://example.co.jp/careers?gh_jid={i}&utm_source=x",
        "content": "&lt;p&gt;年収５００万円〜７００万円&lt;/p&gt;",
    }


class FakeClock:
    def __init__(self) -> None:
        self.t = 0.0
        self.sleeps: list[float] = []

    def sleep(self, s: float) -> None:
        self.sleeps.append(s)
        self.t += s

    def now(self) -> float:
        return self.t


def make_fetcher(handler, budget: int = 12):
    clock = FakeClock()
    calls: list[str] = []

    def wrapped(req: httpx.Request) -> httpx.Response:
        calls.append(str(req.url))
        return handler(req)

    f = JobsFetcher(budget=budget, transport=httpx.MockTransport(wrapped),
                    sleep=clock.sleep, clock=clock.now)
    return f, clock, calls


class NormalizeTests(unittest.TestCase):
    def test_salary(self):
        self.assertEqual(nz.parse_salary("年収５００万円").salary_min, 5_000_000)
        s = nz.parse_salary("理論年収1,500万円〜2,000万円")
        self.assertEqual((s.salary_type, s.salary_min, s.salary_max), ("annual", 15_000_000, 20_000_000))
        s = nz.parse_salary("月給 250,000円～300,000円")
        self.assertEqual((s.salary_type, s.salary_min, s.salary_max), ("monthly", 250_000, 300_000))
        self.assertEqual(nz.parse_salary("時給1,200円").salary_type, "hourly")
        s = nz.parse_salary("交通費 月額50,000円まで\n時給1,500円")
        self.assertEqual((s.salary_type, s.salary_min), ("hourly", 1500))
        s = nz.parse_salary("¥15M to ¥20M per year")
        self.assertEqual((s.salary_min, s.salary_max), (15_000_000, 20_000_000))

    def test_location(self):
        loc = nz.parse_location("東京都渋谷区")
        self.assertEqual((loc.prefecture, loc.city), ("TOKYO", "渋谷区"))
        loc = nz.parse_location("Yokohama, Japan")
        self.assertEqual((loc.prefecture, loc.city), ("KANAGAWA", "横浜市"))
        self.assertTrue(nz.is_japan_location(["リモート（日本）"]))
        self.assertFalse(nz.is_japan_location(["Remote"]))
        self.assertFalse(nz.is_japan_location(["リモート"]))
        self.assertFalse(nz.is_japan_location(["Taipei, Taiwan"]))

    def test_canonical_keeps_job_id(self):
        self.assertEqual(
            nz.canonical_url("https://Ex.com/jobs/?gh_jid=1&utm_source=a#top"),
            "https://ex.com/jobs?gh_jid=1",
        )

    def test_employment(self):
        self.assertEqual(nz.parse_employment_type("International Sales"), "other")
        self.assertEqual(nz.parse_employment_type("アルバイト"), "part_time")
        self.assertEqual(nz.parse_employment_type("ビジネスパートナー"), "other")


class AtsTests(unittest.TestCase):
    def test_greenhouse(self):
        rows = ats.normalize_board(GH, [gh_job(1), gh_job(2, "Berlin, Germany")])
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["external_id"], "acme:1")
        self.assertEqual(rows[0]["salary_max"], 7_000_000)

    def test_lever(self):
        item = {
            "id": "abc", "text": "Backend Engineer", "country": "JP",
            "categories": {"location": "Tokyo", "commitment": "Full-time"},
            "hostedUrl": "https://jobs.lever.co/beta/abc",
            "applyUrl": "https://jobs.lever.co/beta/abc/apply",
            "descriptionPlain": "x" * 1000,
            "salaryRange": {"min": 6000000, "max": 9000000, "currency": "JPY",
                            "interval": "per-year-salary"},
        }
        row = ats.normalize_board(LV, [item])[0]
        self.assertEqual(row["employment_type"], "full_time")
        self.assertEqual(row["salary_type"], "annual")
        self.assertLessEqual(len(row["description"]), 400)
        self.assertTrue(row["apply_url"].endswith("/apply"))

    def test_assume_japan_only_fills_vague_locations(self):
        src = {**GH, "assume_japan": True}
        rows = ats.normalize_board(src, [gh_job(1, "Hybrid"), gh_job(2, "Berlin, Germany")])
        self.assertEqual([r["external_id"] for r in rows], ["acme:1"])

    def test_samples_valid(self):
        self.assertTrue(run_ats.load_sample_sources())


class FetcherTests(unittest.TestCase):
    def test_spacing(self):
        f, clock, calls = make_fetcher(lambda r: httpx.Response(404 if r.url.path == "/robots.txt" else 200, text="{}"))
        f.fetch("https://api.lever.co/v0/postings/a")
        f.fetch("https://api.lever.co/v0/postings/b")
        self.assertEqual(len(calls), 3)
        self.assertEqual(len(clock.sleeps), 2)
        self.assertTrue(all(s >= 90 for s in clock.sleeps))

    def test_robots(self):
        f, _, calls = make_fetcher(lambda r: httpx.Response(200, text="User-agent: *\nDisallow: /"))
        self.assertEqual(f.fetch("https://api.lever.co/x").reason, "robots_disallow")
        self.assertEqual(len(calls), 1)
        f, _, calls = make_fetcher(lambda r: httpx.Response(503))
        self.assertTrue(f.fetch("https://api.lever.co/x").reason.startswith("robots_unavailable"))
        self.assertEqual(len(calls), 1)

    def test_portal_and_budget(self):
        f, _, calls = make_fetcher(lambda r: httpx.Response(404), budget=1)
        self.assertEqual(f.fetch("https://jp.indeed.com/jobs").reason, "blocked_portal")
        self.assertEqual(calls, [])
        with self.assertRaises(BudgetExhausted):
            f.fetch("https://api.lever.co/x")


class RunTests(unittest.TestCase):
    def _store(self):
        store = MemoryStore()
        store.seed_sources([{k: v for k, v in GH.items() if k != "id"}], policy.utc_now())
        return store

    def _handler(self, payload, status=200, headers=None):
        def h(req):
            if req.url.path == "/robots.txt":
                return httpx.Response(404)
            return httpx.Response(status, content=json.dumps(payload).encode(), headers=headers or {})
        return h

    def _redue(self, store):
        for s in store.sources.values():
            s["next_crawl_at"] = policy.utc_now().isoformat()

    def test_upsert_and_deactivate(self):
        store = self._store()
        f, _, _ = make_fetcher(self._handler({"jobs": [gh_job(1), gh_job(2)]}))
        run_ats.run(store, f)
        self.assertEqual(len(store.jobs), 2)
        self._redue(store)
        f, _, _ = make_fetcher(self._handler({"jobs": [gh_job(1)]}))
        run_ats.run(store, f)
        self.assertEqual(store.logs[-1]["jobs_upserted"], 0)
        self.assertEqual(store.logs[-1]["jobs_deactivated"], 1)

    def test_failure_keeps_jobs(self):
        store = self._store()
        f, _, _ = make_fetcher(self._handler({"jobs": [gh_job(1)]}))
        run_ats.run(store, f)
        self._redue(store)
        f, _, _ = make_fetcher(self._handler({}, 429, {"Retry-After": "7200"}))
        run_ats.run(store, f)
        self.assertTrue(all(j["is_active"] for j in store.jobs.values()))
        src = next(iter(store.sources.values()))
        delta = policy.parse_ts(src["next_crawl_at"]) - policy.utc_now()
        self.assertGreater(delta.total_seconds(), 7000)

    def test_empty_board_and_304_keep_jobs(self):
        store = self._store()
        f, _, _ = make_fetcher(self._handler({"jobs": [gh_job(1)]}, headers={"ETag": '"a"'}))
        run_ats.run(store, f)
        self._redue(store)
        f, _, _ = make_fetcher(self._handler({}, 304))
        run_ats.run(store, f)
        self.assertEqual(store.logs[-1]["status"], "not_modified")
        self._redue(store)
        f, _, _ = make_fetcher(self._handler({"jobs": []}))
        run_ats.run(store, f)
        self.assertTrue(all(j["is_active"] for j in store.jobs.values()))

    def test_blocked_pauses_week(self):
        store = self._store()
        f, _, _ = make_fetcher(self._handler({}, 403))
        run_ats.run(store, f)
        src = next(iter(store.sources.values()))
        self.assertEqual(src["paused_reason"], "http_403")
        self.assertGreater((policy.parse_ts(src["next_crawl_at"]) - policy.utc_now()).days, 5)

    def test_daily_budget_from_logs(self):
        store = self._store()
        store.log({"request_count": policy.MAX_REQUESTS_PER_DAY,
                   "executed_at": policy.utc_now().isoformat()})
        f, _, calls = make_fetcher(self._handler({"jobs": [gh_job(1)]}))
        run_ats.run(store, f)
        self.assertEqual(calls, [])

    def test_offline_dry_run(self):
        self.assertEqual(run_ats.main(["--dry-run"]), 0)

    def test_backoff_cap(self):
        now = policy.utc_now()
        nxt, _, used = policy.next_failure_at(policy.start_of_utc_day(now).isoformat(), 2, now)
        self.assertEqual(used, 3)
        self.assertGreater(nxt, policy.start_of_utc_day(now))
        self.assertNotEqual(nxt.date(), now.date())


if __name__ == "__main__":
    unittest.main()
