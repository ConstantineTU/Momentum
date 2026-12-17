import { defineConfig, devices } from "@playwright/test";

const demoTests = "e2e/web";

// Real browsers keep a page for Back, and Playwright turns that off. The demo
// has to work with it, so here it is on again.
const chromium = {
  ...devices["Desktop Chrome"],
  // The full browser, which the extension needs anyway, instead of a second
  // download with a headless one.
  channel: "chromium",
  launchOptions: { ignoreDefaultArgs: ["--disable-back-forward-cache"] },
};
const firefox = {
  ...devices["Desktop Firefox"],
  launchOptions: { firefoxUserPrefs: { "fission.bfcacheInParent": true } },
};

export default defineConfig({
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:4173/Momentum/",
    locale: "en-US",
    // Without a graphics card every frame of an animation over blurred glass is
    // slow. The app still goes through the same steps, only at once.
    contextOptions: { reducedMotion: "reduce" },
    trace: "retain-on-failure",
  },
  projects: [
    { name: "extension", testDir: "e2e/extension" },
    {
      name: "demo in Chromium",
      testDir: demoTests,
      use: chromium,
    },
    {
      name: "demo in Firefox",
      testDir: demoTests,
      use: firefox,
    },
    {
      name: "demo in WebKit",
      testDir: demoTests,
      use: devices["Desktop Safari"],
    },
    {
      name: "demo on a phone",
      testDir: demoTests,
      use: {
        ...chromium,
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
