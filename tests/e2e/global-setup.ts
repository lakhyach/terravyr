/**
 * Global setup — signs in once as audit@terravyr.io and saves the auth
 * cookie to tests/e2e/auth-state.json.  All authenticated tests reuse it.
 */
import { chromium } from "@playwright/test";

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3002";

export default async function globalSetup() {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ baseURL: BASE });
  const page = await ctx.newPage();

  await page.goto("/signin");
  // Use name-based selector which is reliable regardless of placeholder text
  await page.waitForSelector('input[name="email"]', { timeout: 30000 });
  await page.fill('input[name="email"]', "audit@terravyr.io");
  await page.fill('input[name="password"]', "Launch2026!");
  await Promise.all([
    page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 20000 }).catch(() => {}),
    page.locator('button:has-text("Sign In")').click(),
  ]);

  const url = page.url();
  if (!url.includes("/dashboard") && !url.includes("/onboarding")) {
    console.warn(`⚠ Auth setup landed on ${url} — continuing with whatever state exists`);
  }

  await ctx.storageState({ path: "tests/e2e/auth-state.json" });
  await browser.close();
  console.log("✓ Global auth state saved — landed on:", url);
}
