"""Offline tests for the JSON-LD collector."""

from __future__ import annotations

import json
import sys
import unittest
from datetime import timedelta
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import jsonld  # noqa: E402
import policy  # noqa: E402
import run_ats  # noqa: E402
import run_jobs  # noqa: E402
from fetcher import JobsFetcher  # noqa: E402
from store import MemoryStore  # noqa: E402

BASE = "https://careers.example.co.jp"
SRC = {"company_name": "Example", "source_type": "json_ld", "target_identifier": f"{BASE}/careers"}


def posting(**extra) -> dict:
    return {
        "@type": "JobPosting", "title": "Engineer",
        "jobLocation": {"address": {"addressRegion": "東京都", "addressCountry": "JP"}},
        **extra,
    }


def html(data) -> str:
    return f'<script type="application/ld+json">{json.dumps(data)}</script>'


class Site:
    def __init__(self, routes: dict[str, tuple[int, str]]) -> None:
        self.routes = routes
        self.calls: list[str] = []

    def fetcher(self) -> JobsFetcher:
        def handler(req: httpx.Request) -> httpx.Response:
            self.calls.append(req.url.path)
            if req.url.path == "/robots.txt":
                return httpx.Response(404)
            status, body = self.routes.get(req.url.path, (404, ""))
            return httpx.Response(status, text=body)

        return JobsFetcher(transport=httpx.MockTransport(handler), sleep=lambda _s: None)


class ParseTests(unittest.TestCase):
    def test_shapes(self):
        for data in (posting(), [posting()], {"@graph": [posting()]},
                     {"@type": "ItemList", "itemListElement": [{"@type": "ListItem", "item": posting()}]}):
            self.assertEqual(len(jsonld.job_postings(jsonld.parse_page(html(data)))), 1)

    def test_fixture_fields(self):
        fx = json.loads(run_ats.FIXTURES.read_text(encoding="utf-8"))["json_ld"]
        row = jsonld.normalize_posting(SRC, f"{BASE}/careers/3001", fx["3001"], policy.utc_now())
        self.assertEqual((row["prefecture"], row["city"]), ("TOKYO", "品川区"))
        self.assertEqual((row["salary_type"], row["salary_max"]), ("annual", 10_000_000))
        self.assertEqual(row["employment_type"], "full_time")
        self.assertEqual(row["company_name"], "株式会社サンプル")

    def test_foreign_excluded(self):
        p = posting(jobLocation={"address": {"addressLocality": "Paris", "addressCountry": "FR"}})
        src = {**SRC, "assume_japan": True}
        self.assertIsNone(jsonld.normalize_posting(src, f"{BASE}/c/1", p, policy.utc_now()))

    def test_target_validation(self):
        for bad in ("http://example.com/jobs", "https://127.0.0.1/jobs",
                    "https://jp.indeed.com/jobs", "https://herp.careers/careers"):
            with self.assertRaises(ValueError):
                jsonld.validate_target(bad)

    def test_sitemap(self):
        xml = (f'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
               f"<url><loc>{BASE}/jobs/1</loc></url><url><loc>{BASE}/about</loc></url>"
               f"<url><loc>https://other.com/jobs/2</loc></url></urlset>").encode()
        locs, _ = jsonld.parse_sitemap(xml)
        self.assertEqual(jsonld.sitemap_job_urls(f"{BASE}/sitemap.xml", locs), [f"{BASE}/jobs/1"])
        with self.assertRaises(ValueError):
            jsonld.parse_sitemap(b'<!DOCTYPE x [<!ENTITY a "b">]><urlset/>')


class CrawlTests(unittest.TestCase):
    def setUp(self):
        self.store = MemoryStore()
        self.store.seed_sources([dict(SRC)], policy.utc_now())
        self.src = next(iter(self.store.sources.values()))
        links = "".join(f'<a href="/careers/{i}">x</a>' for i in range(1, 6))
        self.site = Site({"/careers": (200, links),
                          **{f"/careers/{i}": (200, html(posting(title=f"Job {i}")))
                             for i in range(1, 6)}})

    def run_once(self):
        self.src["next_crawl_at"] = policy.utc_now().isoformat()
        self.store.logs.clear()
        self.site.calls.clear()
        run_ats.run(self.store, self.site.fetcher(), source_types=("json_ld",))

    def age_pages(self):
        old = (policy.utc_now() - timedelta(days=policy.JSONLD_REVISIT_DAYS + 1)).isoformat()
        for state in self.src["crawl_cursor"]["pages"].values():
            state["checked"] = old

    def test_rotation(self):
        self.run_once()
        self.assertEqual(len(self.store.jobs), 3)
        self.run_once()
        self.assertEqual(len(self.store.jobs), 5)
        self.assertNotIn("/careers", self.site.calls)
        self.run_once()
        self.assertEqual(self.site.calls, [])

    def test_404_and_expiry(self):
        self.run_once()
        self.run_once()
        self.age_pages()
        self.site.routes["/careers/1"] = (404, "")
        self.site.routes["/careers/2"] = (200, html(posting(validThrough="2020-01-01")))
        self.run_once()
        active = {j["canonical_url"] for j in self.store.jobs.values() if j["is_active"]}
        self.assertNotIn(f"{BASE}/careers/1", active)
        self.assertNotIn(f"{BASE}/careers/2", active)
        self.assertIn(f"{BASE}/careers/3", active)

    def test_throttle_stops(self):
        self.site.routes["/careers/1"] = (429, "")
        self.run_once()
        self.assertEqual(self.store.logs[-1]["error_message"], "http_429")
        self.assertNotIn("/careers/2", self.site.calls)

    def test_offline_expiry(self):
        self.run_once()
        job = next(iter(self.store.jobs.values()))
        job["valid_through"] = "2020-01-01T00:00:00+00:00"
        self.assertEqual(self.store.expire(policy.utc_now()), 1)

    def test_combined_dry_run(self):
        self.assertEqual(run_jobs.main(["--dry-run"]), 0)
        self.assertTrue(run_jobs.load_all_samples())


if __name__ == "__main__":
    unittest.main()
