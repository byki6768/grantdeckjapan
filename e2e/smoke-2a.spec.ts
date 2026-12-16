import { expect, test } from "@playwright/test";

test.describe("Step 2A smoke", () => {
  test("intro sound default off, English Skip, then lobby HUD", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.getByTestId("intro-screen")).toBeVisible();
    await expect(page.getByTestId("logout-button")).toHaveCount(0);
    await expect(page.getByTestId("intro-skip")).toHaveText("Skip");

    const video = page.getByTestId("intro-video");
    if (await video.count()) {
      await expect(video).toHaveJSProperty("muted", true);
    }

    await page.getByTestId("intro-skip").click({ force: true });
    await expect(page.getByTestId("intro-screen")).toHaveCount(0, {
      timeout: 10_000,
    });
    await expect(page.getByTestId("lobby-screen")).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByTestId("top-hud")).toBeVisible();
    await expect(page.getByTestId("logout-button")).toBeVisible();
    await expect(page.getByTestId("floating-menu")).toBeVisible();

    const lang = page.getByTestId("lang-cycle");
    await expect(lang).toHaveText("日");
    await lang.click();
    await expect(lang).toHaveText("EN");
    await lang.click();
    await expect(lang).toHaveText("한");
    await lang.click();
    await expect(lang).toHaveText("日");

    await page.getByTestId("wallet-card-gacha").click({ force: true });
    await expect(page.getByTestId("gacha-modal")).toBeVisible();
  });
});
