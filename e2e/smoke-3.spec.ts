import { expect, test } from "@playwright/test";

test.describe("Step 3 integrations", () => {
  test("photo API returns cache, unsplash, or graceful fallback", async ({
    request,
  }) => {
    const res = await request.get(
      "/api/photo?query=tokyo%20office%20architecture&orientation=landscape",
    );
    expect(res.ok()).toBeTruthy();
    const json = await res.json();
    if (json.fallback) {
      expect(json.gradient).toBeTruthy();
    } else {
      expect(json.regularUrl).toContain("images.unsplash.com");
      expect(json.photographerHref).toContain("utm_source=grantdeck_japan");
      expect(json.creditText).toContain("Unsplash");
    }
  });

  test("quest API returns ranked grants with mock/live/gemini mode", async ({
    request,
  }) => {
    const res = await request.post("/api/quest", {
      data: {
        category: "startup",
        readiness: 60,
        deadlineFilter: "ai",
        nationwide: true,
        lang: "ja",
      },
    });
    expect(res.ok()).toBeTruthy();
    const json = await res.json();
    expect(json.ok).toBeTruthy();
    expect(["gemini", "live", "mock"]).toContain(json.mode);
    expect(Array.isArray(json.grants)).toBeTruthy();
    expect(json.grants.length).toBeGreaterThan(0);
    expect(json.grants[0].eligibilityQuoteJa).toBeTruthy();
  });

  test("quest flow still reaches swipe deck", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("intro-skip").click({ force: true });
    await page.getByTestId("wallet-card-startup").click({ force: true });
    await page.getByTestId("guest-nickname").fill("Step3Tester");
    await page.getByTestId("guest-continue").click();
    await page.getByTestId("eligibility-continue").click();
    await page.getByTestId("readiness-continue").click();
    await expect(page.getByTestId("screen-swipeDeck")).toBeVisible({
      timeout: 20_000,
    });
  });
});
