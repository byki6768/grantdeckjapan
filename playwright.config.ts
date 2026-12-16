import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "on-first-retry",
  },
  webServer: {
    command: "npm run dev -- --port 3000",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    {
      name: "portrait-390x780",
      use: {
        browserName: "chromium",
        viewport: { width: 390, height: 780 },
        hasTouch: true,
        isMobile: true,
      },
    },
    {
      name: "landscape-760x450",
      use: {
        browserName: "chromium",
        viewport: { width: 760, height: 450 },
      },
    },
    {
      name: "desktop-1160x760",
      use: {
        browserName: "chromium",
        viewport: { width: 1160, height: 760 },
      },
    },
  ],
});
