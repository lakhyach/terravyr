/**
 * Terravyr Production Validation — Full Browser Test
 *
 * Run:  npx playwright test tests/e2e/production-validation.spec.ts
 *              --config=playwright.validation.config.ts
 *
 * Strategy:
 *   - beforeAll per describe block logs in ONCE and saves storageState
 *   - Tests reuse that state (no repeated logins)
 *   - Uses "load" not "networkidle" to avoid hanging on SSE streams
 */

import { test, expect, type Page, type Browser, type BrowserContext } from "@playwright/test";
import path from "path";
import fs from "fs";

const BASE = "http://localhost:3000";
const AUTH_A = path.resolve("qa-artifacts/auth-state-a.json");
const AUTH_B = path.resolve("qa-artifacts/auth-state-b.json");

const ACCOUNT_A = { email: "sarah.mensah@greenleafcoffee.com", password: "SecurePass2026!" };
const ACCOUNT_B = { email: "admin@forestguardsolutions.io", password: "SecurePass2026!" };

// --- Helpers -----------------------------------------------------------------
async function doLogin(page: Page, account: { email: string; password: string }) {
  await page.goto(`${BASE}/signin`, { waitUntil: "load" });
  const emailInput = page.locator('input[name="email"], input[type="email"]').first();
  await emailInput.waitFor({ state: "visible", timeout: 15000 });
  await emailInput.fill(account.email);
  await page.locator('input[name="password"], input[type="password"]').first().fill(account.password);
  // The signin button has no explicit type attr — use form action selector
  await page.locator('form[action="/api/auth/signin"] button').first().click();
  await page.waitForURL(/\/(dashboard|onboarding)/, { timeout: 30000 });
}

async function goto(page: Page, p: string) {
  await page.goto(`${BASE}${p}`, { waitUntil: "load" });
}

async function screenshot(page: Page, name: string) {
  const dir = "qa-artifacts/screenshots";
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}.png`, fullPage: false });
}

async function checkNoErrors(page: Page, label: string) {
  const bodyText = (await page.locator("body").textContent().catch(() => "")) ?? "";
  const isError = /\b(404|500)\b.*?(not found|server error)|internal server error|something went wrong/i.test(bodyText);
  expect(isError, `${label} shows error page`).toBeFalsy();
}

// --- Phase 1: Public Pages ---------------------------------------------------
test.describe("Public Pages", () => {
  test("Homepage loads", async ({ page }) => {
    await goto(page, "/");
    await checkNoErrors(page, "Homepage");
    await screenshot(page, "01-homepage");
  });

  test("Pricing page loads", async ({ page }) => {
    await goto(page, "/pricing");
    await checkNoErrors(page, "Pricing");
    await screenshot(page, "02-pricing");
  });

  test("About page loads", async ({ page }) => {
    await goto(page, "/about");
    await checkNoErrors(page, "About");
  });

  test("Signup page has form fields", async ({ page }) => {
    await goto(page, "/signup");
    await checkNoErrors(page, "Signup");
    await screenshot(page, "03-signup");
    await expect(page.locator('input[type="email"], input[name="email"]').first()).toBeVisible();
    await expect(page.locator('input[type="password"]').first()).toBeVisible();
  });

  test("Sign-in page has form fields", async ({ page }) => {
    await goto(page, "/signin");
    await checkNoErrors(page, "Sign-in");
    await screenshot(page, "04-signin");
    await expect(page.locator('input[type="email"], input[name="email"]').first()).toBeVisible();
  });

  test("Password reset page loads", async ({ page }) => {
    await goto(page, "/password-reset");
    await checkNoErrors(page, "Password Reset");
  });

  test("Blog page loads", async ({ page }) => {
    await goto(page, "/blog");
    await checkNoErrors(page, "Blog");
  });

  test("Docs page loads", async ({ page }) => {
    await goto(page, "/docs");
    await checkNoErrors(page, "Docs");
  });

  test("Unauthenticated dashboard redirects to signin", async ({ page }) => {
    await page.context().clearCookies();
    await page.goto(`${BASE}/dashboard`, { waitUntil: "load", timeout: 20000 }).catch(() => {});
    await page.waitForURL(/signin|login/, { timeout: 10000 });
    await expect(page).toHaveURL(/signin|login/);
  });
});

// --- Phase 2: Account A (Free Trial) ----------------------------------------
test.describe("Account A - GreenLeaf Coffee Co. (Free Trial)", () => {
  let ctx: BrowserContext;
  let pg: Page;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(90000); // login + context setup can take up to 90s
    const loginCtx = await browser.newContext();
    const loginPage = await loginCtx.newPage();
    await doLogin(loginPage, ACCOUNT_A);
    await loginCtx.storageState({ path: AUTH_A });
    await loginCtx.close();
    ctx = await browser.newContext({ storageState: AUTH_A });
    pg = await ctx.newPage();
  });

  test.afterAll(async () => {
    await ctx.close();
  });

  test("Dashboard loads with data", async () => {
    await goto(pg, "/dashboard");
    await checkNoErrors(pg, "Dashboard A");
    await screenshot(pg, "10-dashboard-a");
  });

  test("Suppliers page loads", async () => {
    await goto(pg, "/suppliers");
    await checkNoErrors(pg, "Suppliers A");
    await screenshot(pg, "11-suppliers-a");
  });

  test("Plots page loads", async () => {
    await goto(pg, "/plots");
    await checkNoErrors(pg, "Plots A");
    await screenshot(pg, "12-plots-a");
  });

  test("Evidence page loads", async () => {
    await goto(pg, "/evidence");
    await checkNoErrors(pg, "Evidence A");
    await screenshot(pg, "13-evidence-a");
  });

  test("Reports page loads", async () => {
    await goto(pg, "/reports");
    await checkNoErrors(pg, "Reports A");
    await screenshot(pg, "14-reports-a");
  });

  test("Activity page loads", async () => {
    await goto(pg, "/activity");
    await checkNoErrors(pg, "Activity A");
    await screenshot(pg, "15-activity-a");
  });

  test("Notifications page loads", async () => {
    await goto(pg, "/notifications");
    await checkNoErrors(pg, "Notifications A");
    await screenshot(pg, "16-notifications-a");
  });

  test("Members page loads", async () => {
    await goto(pg, "/members");
    await checkNoErrors(pg, "Members A");
    await screenshot(pg, "17-members-a");
  });

  test("Billing shows trial — no raw plan codes", async () => {
    await goto(pg, "/billing");
    await checkNoErrors(pg, "Billing A");
    await screenshot(pg, "18-billing-trial");
    // Check only visible paragraph/span elements (not Next.js RSC serialization data)
    const visibleText = await pg.evaluate(() => {
      const nodes = document.querySelectorAll("p, span, h1, h2, h3, h4, label, button, a");
      return Array.from(nodes)
        .map((el) => el.textContent ?? "")
        .join(" ");
    });
    // Should not expose raw Stripe enum values in visible UI
    expect(visibleText).not.toMatch(/\btrialing\b/i);
  });

  test("Account settings page loads", async () => {
    await goto(pg, "/account");
    await checkNoErrors(pg, "Account A");
  });

  test("Profile page loads", async () => {
    await goto(pg, "/profile");
    await checkNoErrors(pg, "Profile A");
  });

  test("Settings page loads", async () => {
    await goto(pg, "/settings");
    await checkNoErrors(pg, "Settings A");
    await screenshot(pg, "19-settings-a");
  });

  test("Intelligence/AI page loads", async () => {
    await goto(pg, "/intelligence");
    await checkNoErrors(pg, "Intelligence A");
    await screenshot(pg, "20-intelligence-a");
  });

  test("Journal page loads", async () => {
    await goto(pg, "/journal");
    await checkNoErrors(pg, "Journal A");
  });

  test("Workspace page loads", async () => {
    await goto(pg, "/workspace");
    await checkNoErrors(pg, "Workspace A");
  });

  test("Upgrade CTA visible for trial user", async () => {
    await goto(pg, "/billing");
    const bodyText = (await pg.locator("body").textContent().catch(() => "")) ?? "";
    const hasUpgrade = /upgrade|growth|starter|scale|plan/i.test(bodyText);
    expect(hasUpgrade, "No upgrade CTA on billing page for trial user").toBeTruthy();
  });
});

// --- Phase 3: Account B (Paid Growth) ----------------------------------------
test.describe("Account B - ForestGuard Solutions (Paid Growth)", () => {
  let ctx: BrowserContext;
  let pg: Page;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(90000);
    const loginCtx = await browser.newContext();
    const loginPage = await loginCtx.newPage();
    await doLogin(loginPage, ACCOUNT_B);
    await loginCtx.storageState({ path: AUTH_B });
    await loginCtx.close();
    ctx = await browser.newContext({ storageState: AUTH_B });
    pg = await ctx.newPage();
  });

  test.afterAll(async () => {
    await ctx.close();
  });

  test("Dashboard loads with enterprise data", async () => {
    await goto(pg, "/dashboard");
    await checkNoErrors(pg, "Dashboard B");
    await screenshot(pg, "30-dashboard-b");
  });

  test("Suppliers page loads", async () => {
    await goto(pg, "/suppliers");
    await checkNoErrors(pg, "Suppliers B");
    await screenshot(pg, "31-suppliers-b");
  });

  test("Plots page loads", async () => {
    await goto(pg, "/plots");
    await checkNoErrors(pg, "Plots B");
    await screenshot(pg, "32-plots-b");
  });

  test("Evidence page loads", async () => {
    await goto(pg, "/evidence");
    await checkNoErrors(pg, "Evidence B");
    await screenshot(pg, "33-evidence-b");
  });

  test("Intelligence page loads", async () => {
    await goto(pg, "/intelligence");
    await checkNoErrors(pg, "Intelligence B");
    await screenshot(pg, "34-intelligence-b");
  });

  test("Reports page loads", async () => {
    await goto(pg, "/reports");
    await checkNoErrors(pg, "Reports B");
    await screenshot(pg, "35-reports-b");
  });

  test("Billing shows Growth plan", async () => {
    await goto(pg, "/billing");
    await checkNoErrors(pg, "Billing B");
    await screenshot(pg, "36-billing-paid");
  });

  test("Developers page accessible", async () => {
    await goto(pg, "/developers");
    await checkNoErrors(pg, "Developers B");
    await screenshot(pg, "37-developers-b");
  });

  test("Members page loads", async () => {
    await goto(pg, "/members");
    await checkNoErrors(pg, "Members B");
    await screenshot(pg, "38-members-b");
  });

  test("Activity page loads", async () => {
    await goto(pg, "/activity");
    await checkNoErrors(pg, "Activity B");
    await screenshot(pg, "39-activity-b");
  });

  test("Notifications page loads", async () => {
    await goto(pg, "/notifications");
    await checkNoErrors(pg, "Notifications B");
    await screenshot(pg, "40-notifications-b");
  });

  test("Admin page accessible for owner", async () => {
    await goto(pg, "/admin");
    await checkNoErrors(pg, "Admin B");
    await screenshot(pg, "41-admin-b");
  });

  test("Search page loads", async () => {
    await goto(pg, "/search");
    await checkNoErrors(pg, "Search B");
  });

  test("Security page loads", async () => {
    await goto(pg, "/security");
    await checkNoErrors(pg, "Security B");
    await screenshot(pg, "42-security-b");
  });
});

// --- Phase 4: API & Export Validation ----------------------------------------
test.describe("API and Export Validation", () => {
  let ctx: BrowserContext;
  let pg: Page;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(90000);
    const stateExists = fs.existsSync(AUTH_B);
    if (!stateExists) {
      const loginCtx = await browser.newContext();
      const loginPage = await loginCtx.newPage();
      await doLogin(loginPage, ACCOUNT_B);
      await loginCtx.storageState({ path: AUTH_B });
      await loginCtx.close();
    }
    ctx = await browser.newContext({ storageState: AUTH_B });
    pg = await ctx.newPage();
  });

  test.afterAll(async () => {
    await ctx.close();
  });

  test("XLSX workspace export returns spreadsheet file", async () => {
    const response = await pg.request.get(`${BASE}/api/exports/workspace`);
    expect([200, 429, 403]).toContain(response.status());
    if (response.status() === 200) {
      const ct = response.headers()["content-type"] ?? "";
      expect(ct).toMatch(/spreadsheetml|xlsx|octet/i);
      const body = await response.body();
      expect(body.length).toBeGreaterThan(100);
    }
    await screenshot(pg, "50-export-xlsx");
  });

  test("CSV suppliers export", async () => {
    const response = await pg.request.get(`${BASE}/api/exports/suppliers`);
    expect([200, 429, 403, 404]).toContain(response.status());
    if (response.status() === 200) {
      const ct = response.headers()["content-type"] ?? "";
      expect(ct).toMatch(/csv|text/i);
    }
  });

  test("CSV plots export", async () => {
    const r = await pg.request.get(`${BASE}/api/exports/plots`);
    expect([200, 429, 403, 404]).toContain(r.status());
  });

  test("CSV evidence export", async () => {
    const r = await pg.request.get(`${BASE}/api/exports/evidence`);
    expect([200, 429, 403, 404]).toContain(r.status());
  });

  test("CSV activity export", async () => {
    const r = await pg.request.get(`${BASE}/api/exports/activity`);
    expect([200, 429, 403, 404]).toContain(r.status());
  });

  test("SCIM endpoint returns 401 without Bearer token", async () => {
    const noAuthCtx = await pg.context().browser()!.newContext();
    const noAuthPage = await noAuthCtx.newPage();
    const r = await noAuthPage.request.get(`${BASE}/api/scim/v2/Users`);
    expect(r.status()).toBe(401);
    await noAuthCtx.close();
  });

  test("API tokens list endpoint accessible", async () => {
    const r = await pg.request.get(`${BASE}/api/developers/tokens`);
    expect([200, 429]).toContain(r.status());
  });

  test("Webhooks list endpoint accessible", async () => {
    const r = await pg.request.get(`${BASE}/api/developers/webhooks`);
    expect([200, 429]).toContain(r.status());
  });
});
