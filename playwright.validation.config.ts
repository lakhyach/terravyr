/**
 * Minimal Playwright config for production validation.
 * - No webServer (dev server already running on port 3000)
 * - No globalSetup (each test handles its own auth)
 * - Targets http://localhost:3000 directly
 */
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "qa-artifacts/playwright-report" }],
    ["json", { outputFile: "qa-artifacts/playwright-results.json" }],
  ],
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "on",
    video: "off",
  },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 1000 },
      },
    },
  ],
});
