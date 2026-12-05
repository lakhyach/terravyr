import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3002";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: Number(process.env.PLAYWRIGHT_WORKERS || 1),
  retries: process.env.CI ? 2 : 1,
  globalSetup: "./tests/e2e/global-setup.ts",
  reporter: [["list"], ["html", { open: "never", outputFolder: "qa-artifacts/playwright-report" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: process.env.PLAYWRIGHT_DEV_SERVER === "true"
      ? `npm run dev -- --hostname 127.0.0.1 --port ${new URL(baseURL).port || "3000"}`
      : "npm run preview",
    url: baseURL,
    env: {
      ...process.env,
      ENV_FILE: ".env.e2e.local",
      PORT: new URL(baseURL).port || "3000",
      HOST: "127.0.0.1",
    },
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 1000 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
