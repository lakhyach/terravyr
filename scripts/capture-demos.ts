/**
 * Terravyr Demo Capture Script
 *
 * Captures automated Playwright screen recordings of key product flows
 * for use in README, documentation, and marketing materials.
 *
 * Prerequisites:
 *   1. Start dev server: npm run dev
 *   2. Seed demo data: node scripts/seed-demo.mjs
 *   3. Run: npx tsx scripts/capture-demos.ts
 *
 * Output: docs/assets/demo/
 *
 * Environment:
 *   DEMO_BASE_URL    - Base URL of running app (default: http://localhost:3000)
 *   DEMO_USER_EMAIL  - Local synthetic user (default: sarah.mensah@greenleafcoffee.com)
 *   DEMO_USER_PWD    - Local seed password (default: SecurePass2026!)
 */

import { chromium, type Page, type Browser, type BrowserContext } from "playwright";
import path from "path";
import fs from "fs";

const BASE_URL = process.env.DEMO_BASE_URL ?? "http://localhost:3000";
const EMAIL = process.env.DEMO_USER_EMAIL ?? "sarah.mensah@greenleafcoffee.com";
const PASSWORD = process.env.DEMO_USER_PWD ?? "SecurePass2026!";
const OUTPUT_DIR = path.join(process.cwd(), "docs", "assets", "demo");

const captureOrigin = new URL(BASE_URL);
if (captureOrigin.protocol !== "http:" || !["localhost", "127.0.0.1", "[::1]"].includes(captureOrigin.hostname)) {
  throw new Error("Demo recordings are restricted to a local HTTP server; hosted applications are never used.");
}

fs.mkdirSync(OUTPUT_DIR, { recursive: true });

type DemoFlow = {
  name: string;
  filename: string;
  capture: (page: Page) => Promise<void>;
};

const flows: DemoFlow[] = [
  {
    name: "Dashboard Overview",
    filename: "01-dashboard.webm",
    async capture(page) {
      await page.goto(`${BASE_URL}/dashboard`);
      await page.waitForLoadState("load");
      await page.waitForTimeout(2000);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
      await page.waitForTimeout(800);
      await page.evaluate(() => window.scrollTo({ top: 500, behavior: "smooth" }));
      await page.waitForTimeout(1200);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
      await page.waitForTimeout(600);
    },
  },
  {
    name: "Supplier Workflow",
    filename: "02-supplier-workflow.webm",
    async capture(page) {
      await page.goto(`${BASE_URL}/suppliers`);
      await page.waitForLoadState("load");
      await page.waitForTimeout(1500);
      await page.evaluate(() => window.scrollTo({ top: 200, behavior: "smooth" }));
      await page.waitForTimeout(800);
    },
  },
  {
    name: "Evidence Upload & AI Extraction",
    filename: "03-evidence-ai-extraction.webm",
    async capture(page) {
      await page.goto(`${BASE_URL}/evidence`);
      await page.waitForLoadState("load");
      await page.waitForTimeout(1500);
      await page.evaluate(() => window.scrollTo({ top: 300, behavior: "smooth" }));
      await page.waitForTimeout(800);
    },
  },
  {
    name: "Compliance Dashboard",
    filename: "04-compliance-dashboard.webm",
    async capture(page) {
      await page.goto(`${BASE_URL}/dashboard`);
      await page.waitForLoadState("load");
      await page.waitForTimeout(1500);
      await page.evaluate(() => window.scrollTo({ top: 600, behavior: "smooth" }));
      await page.waitForTimeout(1500);
    },
  },
  {
    name: "Audit Pack Generation",
    filename: "05-audit-pack.webm",
    async capture(page) {
      await page.goto(`${BASE_URL}/reports`);
      await page.waitForLoadState("load");
      await page.waitForTimeout(1500);
      await page.evaluate(() => window.scrollTo({ top: 200, behavior: "smooth" }));
      await page.waitForTimeout(800);
    },
  },
  {
    name: "Admin & Billing",
    filename: "06-admin-billing.webm",
    async capture(page) {
      await page.goto(`${BASE_URL}/billing`);
      await page.waitForLoadState("load");
      await page.waitForTimeout(1500);
    },
  },
];

async function login(page: Page): Promise<void> {
  await page.goto(`${BASE_URL}/signin`);
  await page.waitForLoadState("load");
  await page.fill('input[type="email"], input[name="email"]', EMAIL);
  await page.fill('input[type="password"], input[name="password"]', PASSWORD);
  await page.click('button[type="submit"], button:has-text("Sign In"), button:has-text("Sign in")');
  await page.waitForURL(`${BASE_URL}/dashboard**`, { timeout: 15_000 });
  console.log("  ✓ Logged in successfully");
}

async function main(): Promise<void> {
  console.log("=".repeat(60));
  console.log("Terravyr Demo Capture");
  console.log("=".repeat(60));
  console.log(`Base URL: ${BASE_URL}`);
  console.log(`Output:   ${OUTPUT_DIR}`);
  console.log("=".repeat(60));

  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });

  // Login once in a plain context to capture cookies
  const loginContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const loginPage = await loginContext.newPage();
  try {
    await login(loginPage);
  } catch (error) {
    console.error("Login failed:", error);
    await browser.close();
    process.exit(1);
  }
  const cookies = await loginContext.cookies();
  await loginContext.close();

  // Capture each flow in its own context with video recording
  let successCount = 0;
  for (const flow of flows) {
    const outputPath = path.join(OUTPUT_DIR, flow.filename);
    const tmpDir = path.join(OUTPUT_DIR, `.tmp-${flow.filename}`);
    fs.mkdirSync(tmpDir, { recursive: true });

    console.log(`\n▶ Capturing: ${flow.name}`);
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: { dir: tmpDir, size: { width: 1440, height: 900 } },
    });
    await ctx.addCookies(cookies);
    const page = await ctx.newPage();
    try {
      await flow.capture(page);
      await page.waitForTimeout(500);
      console.log(`  ✓ Capture complete`);
      successCount++;
    } catch (error) {
      console.warn(`  ⚠ Flow failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      const videoPath = await page.video()?.path();
      await page.close();
      await ctx.close();
      if (videoPath && fs.existsSync(videoPath)) {
        if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
        fs.renameSync(videoPath, outputPath);
      }
      // Clean up tmp dir
      try {
        for (const f of fs.readdirSync(tmpDir)) fs.unlinkSync(path.join(tmpDir, f));
        fs.rmdirSync(tmpDir);
      } catch { /* ignore */ }
    }
  }

  await browser.close();

  const files = fs.readdirSync(OUTPUT_DIR).filter((f) => f.match(/^\d{2}-.*\.webm$/));
  console.log(`\n✓ ${successCount}/${flows.length} flows captured → ${OUTPUT_DIR}`);
  console.log(`  Files: ${files.join(", ")}`);
  console.log("\nTo convert to GIF:");
  console.log("  ffmpeg -i docs/assets/demo/01-dashboard.webm -vf 'fps=10,scale=1200:-1:flags=lanczos' docs/assets/demo/01-dashboard.gif");
  console.log("\nTo convert to MP4:");
  console.log("  ffmpeg -i docs/assets/demo/01-dashboard.webm -c:v libx264 -movflags faststart docs/assets/demo/01-dashboard.mp4");
}

main().catch((error) => {
  console.error("Fatal:", error);
  process.exit(1);
});
