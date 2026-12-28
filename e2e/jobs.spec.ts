import { expect, test, type Page } from "@playwright/test";
import { MOCK_JOBS } from "../src/lib/jobs/mockJobs";
import { matchesJobFilters, parseJobFilters } from "../src/lib/jobs/query";

async function mockJobs(page: Page, mode: "data" | "empty" | "error" = "data") {
  await page.route("**/api/jobs**", async (route) => {
    if (mode === "error") {
      await route.fulfill({ status: 503, json: { ok: false } });
      return;
    }
    const filters = parseJobFilters(new URL(route.request().url()).searchParams);
    const jobs = mode === "empty" ? [] : MOCK_JOBS.filter((j) => matchesJobFilters(j, filters));
    await route.fulfill({
      json: { ok: true, mode: "live", jobs, total: jobs.length, hasMore: false },
    });
  });
}

async function openCard(page: Page, card: string) {
  await page.goto("/");
  await page.getByTestId("intro-skip").click({ force: true });
  await page.getByTestId(`wallet-card-${card}`).click({ force: true });
  await page.getByTestId("guest-nickname").fill("JobsTester");
  await page.getByTestId("guest-continue").click();
  await expect(page.getByTestId("screen-eligibilityFlip")).toBeVisible();
}

test.describe("Jobs", () => {
  test("list, filter, detail and redirect-only apply", async ({ page }) => {
    await mockJobs(page);
    await openCard(page, "jobs");
    await page.getByTestId("eligibility-continue").click();
    await expect(page.getByTestId("job-card")).toHaveCount(3);

    await page.getByTestId("jobs-filter-prefecture").selectOption("OSAKA");
    await expect(page.getByTestId("job-card")).toHaveCount(1);
    await page.getByTestId("jobs-filter-reset").click();
    await page.getByTestId("jobs-filter-remote").click();
    await expect(page.getByTestId("job-card")).toHaveCount(1);
    await page.getByTestId("jobs-filter-employment").selectOption("intern");
    await expect(page.getByTestId("jobs-empty")).toBeVisible();
    await page.getByTestId("jobs-filter-reset").click();
    await page.getByTestId("jobs-filter-salary").selectOption("hourly");
    await expect(page.getByTestId("job-card")).toHaveCount(1);

    await page.getByTestId("job-card").click();
    await expect(page.getByTestId("job-detail")).toBeVisible();
    const apply = page.getByTestId("job-apply");
    await expect(apply).toHaveAttribute("href", "https://example.com/careers/3");
    await expect(apply).toHaveAttribute("target", "_blank");
    await expect(apply).toHaveAttribute("rel", "noopener noreferrer");

    const back = page.getByTestId("job-detail-back");
    if (await back.isVisible()) {
      await back.click();
      await expect(page.getByTestId("jobs-filter-salary")).toHaveValue("hourly");
    }
    await page.getByTestId("jobs-back").click();
    await expect(page.getByTestId("screen-eligibilityFlip")).toBeVisible();
  });

  for (const intent of ["seeking", "hiring"]) {
    test(`AI ${intent} path opens jobs`, async ({ page }) => {
      await mockJobs(page, "empty");
      await openCard(page, "gacha");
      await page.getByTestId(`ai-intent-${intent}`).click();
      await page.getByTestId("eligibility-continue").click();
      await expect(page.getByTestId("jobs-empty")).toBeVisible();
      await expect(page.getByTestId("screen-swipeDeck")).toHaveCount(0);
    });
  }

  test("error state offers retry", async ({ page }) => {
    await mockJobs(page, "error");
    await openCard(page, "jobs");
    await page.getByTestId("eligibility-continue").click();
    await expect(page.getByTestId("jobs-error")).toBeVisible();
    await page.unroute("**/api/jobs**");
    await mockJobs(page);
    await page.getByTestId("jobs-error").getByRole("button").click();
    await expect(page.getByTestId("job-card")).toHaveCount(3);
  });
});
