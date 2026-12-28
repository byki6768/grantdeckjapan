import { expect, test } from "@playwright/test";

async function goToSwipe(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.getByTestId("intro-skip").click({ force: true });
  await page.getByTestId("wallet-card-startup").click({ force: true });
  await page.getByTestId("guest-nickname").fill("VaultTester");
  await page.getByTestId("guest-continue").click();
  await page.getByTestId("eligibility-continue").click();
  await page.getByTestId("readiness-continue").click();
  await expect(page.getByTestId("screen-swipeDeck")).toBeVisible({
    timeout: 10_000,
  });
}

async function openFloatingMenu(page: import("@playwright/test").Page) {
  await page.getByTestId("floating-menu-toggle").click({ force: true });
}

async function clickMenuItem(
  page: import("@playwright/test").Page,
  testId: string,
) {
  const item = page.getByTestId(testId);
  await item.scrollIntoViewIfNeeded();
  await item.evaluate((el) => (el as HTMLButtonElement).click());
}

test.describe("Step 2C smoke", () => {
  test("inspect report, tear ticket, passport and animation lab", async ({
    page,
  }) => {
    await goToSwipe(page);
    await page.getByTestId("swipe-inspect").click();
    await expect(page.getByTestId("screen-grantReport")).toBeVisible();
    await expect(page.getByTestId("unsplash-credit")).toContainText("Unsplash");

    await page.getByTestId("tear-complete").click();
    await expect(page.getByTestId("rubber-stamp")).toBeVisible({
      timeout: 8_000,
    });
    await expect(page.getByTestId("reward-box")).toBeVisible();
    await page.getByTestId("reward-close").click();

    await page.getByRole("button", {
      name: /支援パスポート|Grant Passport|지원 여권/,
    }).click();
    await expect(page.getByTestId("screen-grantPassport")).toBeVisible();

    await openFloatingMenu(page);
    await clickMenuItem(page, "floating-menu-lab");
    await expect(page.getByTestId("screen-animationLab")).toBeVisible();
    await page.getByTestId("lab-M16").click();
    await expect(page.getByTestId("lab-stage")).toContainText("APPLIED");
  });

  test("guest blocked from my info; member password gate works", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("intro-skip").click({ force: true });
    await page.getByTestId("wallet-card-startup").click({ force: true });
    await page.getByTestId("guest-nickname").fill("GuestOnly");
    await page.getByTestId("guest-continue").click();
    await expect(page.getByTestId("screen-eligibilityFlip")).toBeVisible();

    await openFloatingMenu(page);
    await clickMenuItem(page, "floating-menu-myInfo");
    await expect(page.getByTestId("member-lock-modal")).toBeVisible();
    await page
      .getByTestId("member-lock-modal")
      .getByRole("button", { name: /閉じる|Close|닫기/ })
      .click();

    await page.getByTestId("logout-button").click();
    await page.getByTestId("logout-confirm").click();
    await page.goto("/");
    await page.getByTestId("intro-skip").click({ force: true });
    await page.getByTestId("wallet-card-startup").click({ force: true });
    await page.getByRole("button", { name: /ログイン|Log in|로그인/ }).click();
    await page.getByTestId("auth-identifier").fill("founder@example.com");
    await page.getByTestId("auth-password").fill("secret12");
    await page.getByTestId("auth-submit").click();
    await expect(page.getByTestId("screen-eligibilityFlip")).toBeVisible();

    await openFloatingMenu(page);
    await clickMenuItem(page, "floating-menu-myInfo");
    await expect(page.getByTestId("screen-myInfoGate")).toBeVisible();
    await page.getByTestId("myinfo-unlock").click();
    await expect(page.getByTestId("myinfo-error")).toBeVisible();
    await page.getByTestId("myinfo-password").fill("demo");
    await page.getByTestId("myinfo-unlock").click();
    await expect(page.getByTestId("screen-myInfo")).toBeVisible();
  });
});
