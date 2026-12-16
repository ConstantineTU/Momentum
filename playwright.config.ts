import { defineConfig, devices } from "@playwright/test";

const demo = { testDir: "e2e/web", locale: "en-US" };

export default defineConfig({
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:4173/Momentum/",
    locale: "en-US",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "extension", testDir: "e2e/extension" },
    {
      name: "demo in Chromium",
      testDir: demo.testDir,
      // The full browser, which the extension needs anyway, instead of a second
      // download with a headless one.
      use: { ...devices["Desktop Chrome"], channel: "chromium" },
    },
    {
      name: "demo in Firefox",
      testDir: demo.testDir,
      use: devices["Desktop Firefox"],
    },
    {
      name: "demo in WebKit",
      testDir: demo.testDir,
      use: devices["Desktop Safari"],
    },
    {
      name: "demo on a phone",
      testDir: demo.testDir,
      use: {
        ...devices["Desktop Chrome"],
        channel: "chromium",
        viewport: { width: 360, height: 740 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: "npm run preview --workspace @momentum/web",
    url: "http://localhost:4173/Momentum/",
    reuseExistingServer: !process.env.CI,
  },
});
