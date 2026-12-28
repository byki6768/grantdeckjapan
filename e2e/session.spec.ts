import { expect, test, type Page } from "@playwright/test";

const SESSION_KEY = "grantdeck.session.v1";
const OAUTH_USER = {
  id: "6f1c2a4e-8b3d-4c5e-9a7f-1b2c3d4e5f60",
  aud: "authenticated",
  role: "authenticated",
  email: "oauth@example.com",
  app_metadata: { provider: "google" },
  user_metadata: { full_name: "OAuth Founder" },
  created_at: "2026-01-01T00:00:00Z",
};

async function isolateAuth(page: Page) {
  await page.route("**/api/auth/sync-profile", (route) =>
    route.fulfill({ json: { ok: true, mode: "mock" } }),
  );
  await page.route("**/auth/v1/**", (route) => {
    const url = route.request().url();
    if (url.includes("/auth/v1/user")) return route.fulfill({ json: OAUTH_USER });
    if (url.includes("/auth/v1/logout")) return route.fulfill({ status: 204 });
    return route.fulfill({ status: 400, json: { error: "invalid_grant", msg: "test" } });
  });
}

async function openMenuItem(page: Page, key: string) {
  await page.getByTestId("floating-menu-toggle").click({ force: true });
  await page
    .getByTestId(`floating-menu-${key}`)
    .evaluate((el) => (el as HTMLButtonElement).click());
}

async function enterLobby(page: Page) {
  await page.goto("/");
  await page.getByTestId("intro-skip").click({ force: true });
  await expect(page.getByTestId("lobby-screen")).toBeVisible();
}

async function signInAsGuest(page: Page, nickname: string) {
  await enterLobby(page);
  await page.getByTestId("wallet-card-startup").click({ force: true });
  await page.getByTestId("guest-nickname").fill(nickname);
  await page.getByTestId("guest-continue").click();
  await expect(page.getByTestId("screen-eligibilityFlip")).toBeVisible();
}

function fakeJwt() {
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: OAUTH_USER.id, exp })}.sig`;
}

test.describe("Session persistence", () => {
  test.beforeEach(async ({ page }) => {
    await isolateAuth(page);
  });

  test("guest nickname and ID survive navigation and reload until logout", async ({
    page,
  }) => {
    await signInAsGuest(page, "KeepGuest");
    const hud = page.getByTestId("hud-nickname");
    await expect(hud).toHaveText("KeepGuest");

    await openMenuItem(page, "myPage");
    const loginId = await page.getByTestId("mypage-login-id").textContent();
    expect(loginId).toMatch(/^guest-/);

    await openMenuItem(page, "layout");
    await expect(hud).toHaveText("KeepGuest");

    await page.reload();
    await expect(page.getByTestId("lobby-screen")).toBeVisible();
    await expect(hud).toHaveText("KeepGuest");

    await openMenuItem(page, "myPage");
    await expect(page.getByTestId("mypage-nickname")).toHaveValue("KeepGuest");
    await expect(page.getByTestId("mypage-login-id")).toHaveText(loginId ?? "");

    await openMenuItem(page, "lobby");
    await page.getByTestId("wallet-card-startup").click({ force: true });
    await expect(page.getByTestId("screen-eligibilityFlip")).toBeVisible();

    await openMenuItem(page, "myInfo");
    await page.getByTestId("member-lock-modal").getByRole("button").first().click();
    await expect(page.getByTestId("auth-active-guest")).toContainText("KeepGuest");
    await expect(page.getByTestId("auth-nickname")).toHaveValue("KeepGuest");
    await page.getByTestId("auth-keep-guest").click();
    await expect(hud).toHaveText("KeepGuest");

    await page.getByTestId("logout-button").click();
    await page.getByTestId("logout-confirm").click();
    await expect(page.getByTestId("screen-login")).toBeVisible();
    expect(await page.evaluate((key) => sessionStorage.getItem(key), SESSION_KEY)).toBeNull();

    await page.reload();
    await expect(page.getByTestId("intro-screen")).toBeVisible();
  });

  test("member login ID survives reload", async ({ page }) => {
    await enterLobby(page);
    await page.getByTestId("wallet-card-startup").click({ force: true });
    await page.getByRole("button", { name: /ログイン|Log in|로그인/ }).click();
    await page.getByTestId("auth-identifier").fill("founder@example.com");
    await page.getByTestId("auth-password").fill("secret12");
    await page.getByTestId("auth-submit").click();
    await expect(page.getByTestId("hud-nickname")).toHaveText("founder");

    await page.reload();
    await expect(page.getByTestId("hud-nickname")).toHaveText("founder");
    await openMenuItem(page, "myPage");
    await expect(page.getByTestId("mypage-login-id")).toHaveText("fo***@example.com");
  });

  test("Google OAuth return creates and keeps a member session", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("intro-screen")).toBeVisible();
    await page.evaluate(() => {
      sessionStorage.setItem(
        "grantdeck.oauth.pending.v1",
        JSON.stringify({ lang: "ja", selectedCategory: "startup" }),
      );
    });
    await page.goto(
      `/#access_token=${fakeJwt()}&expires_in=3600&refresh_token=test&token_type=bearer`,
    );
    await page.reload();

    await expect(page.getByTestId("screen-eligibilityFlip")).toBeVisible();
    await expect(page.getByTestId("hud-nickname")).toHaveText("OAuth Founder");

    await page.reload();
    await expect(page.getByTestId("hud-nickname")).toHaveText("OAuth Founder");
    await openMenuItem(page, "myPage");
    await expect(page.getByTestId("mypage-login-id")).toHaveText("oa***@example.com");
  });

  test("My Page asks for sign-in before an identity exists", async ({ page }) => {
    await enterLobby(page);
    await openMenuItem(page, "myPage");
    await expect(page.getByTestId("screen-guestGate")).toBeVisible();
  });
});
