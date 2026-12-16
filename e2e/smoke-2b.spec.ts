import { expect, test } from "@playwright/test";

test.describe("Step 2B smoke", () => {
  test("guest auth -> flip -> readiness -> shimmer -> swipe", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("intro-skip").click({ force: true });
    await expect(page.getByTestId("lobby-screen")).toBeVisible();

    await page.getByTestId("wallet-card-startup").click({ force: true });
    await expect(page.getByTestId("screen-guestGate")).toBeVisible();

    await page.getByTestId("guest-continue").click();
    await expect(page.getByTestId("guest-error")).toBeVisible();

    await page.getByTestId("guest-nickname").fill("TokyoFounder");
    await page.getByTestId("guest-continue").click();
    await expect(page.getByTestId("screen-eligibilityFlip")).toBeVisible();

    await page.getByTestId("flip-card").first().click();
    await page.getByTestId("eligibility-continue").click();
    await expect(page.getByTestId("screen-readinessDial")).toBeVisible();

    await page.getByTestId("readiness-slider").fill("80");
    await page.getByTestId("deadline-d7").click();
    await page.getByTestId("readiness-continue").click();
    await expect(page.getByTestId("screen-aiLoading")).toBeVisible();
    await expect(page.getByTestId("screen-swipeDeck")).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByTestId("logout-button")).toBeVisible();

    await page.getByTestId("swipe-save").click();
    await expect(page.getByTestId("toast")).toBeVisible();
  });

  test("login shake on empty fields and no logout icon", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("intro-skip").click({ force: true });
    await page.getByTestId("wallet-card-startup").click({ force: true });
    await page.getByTestId("screen-guestGate").getByRole("button", {
      name: /ログイン|Log in|로그인/,
    }).click();
    await expect(page.getByTestId("screen-login")).toBeVisible();
    await expect(page.getByTestId("logout-button")).toHaveCount(0);
    await page.getByTestId("auth-submit").click();
    await expect(page.getByTestId("auth-error")).toBeVisible();
  });
});
