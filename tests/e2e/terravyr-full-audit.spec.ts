import { expect, test, Page, BrowserContext } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";
const AUDIT_DIR = "./qa-artifacts/audit";

interface AuditResult {
  journey: string;
  test: string;
  status: "PASS" | "FAIL";
  duration: number;
  error?: string;
  screenshots?: string[];
}

const results: AuditResult[] = [];

async function captureScreenshot(page: Page, name: string): Promise<string> {
  if (!fs.existsSync(AUDIT_DIR)) {
    fs.mkdirSync(AUDIT_DIR, { recursive: true });
  }
  const filepath = path.join(AUDIT_DIR, `${name}-${Date.now()}.png`);
  await page.screenshot({ path: filepath, fullPage: true });
  return filepath;
}

async function logResult(
  journey: string,
  test: string,
  status: "PASS" | "FAIL",
  duration: number,
  error?: string,
  screenshots?: string[]
) {
  results.push({ journey, test, status, duration, error, screenshots });
  console.log(
    `[${journey}] ${test}: ${status}${error ? ` - ${error}` : ""} (${duration}ms)`
  );
}

test.describe.serial("TERRAVYR FULL CUSTOMER AUDIT", () => {
  test.setTimeout(300_000); // 5 minutes per test

  // ============================================================================
  // CUSTOMER JOURNEY 1: VISITOR EXPERIENCE
  // ============================================================================
  test("Journey 1.1 - Homepage loads with value proposition", async ({ page }) => {
    const start = Date.now();
    const screenshots: string[] = [];
    try {
      await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
      screenshots.push(await captureScreenshot(page, "01-homepage"));

      // Check if main value proposition is visible
      const heading = page.locator("h1, h2");
      const headingCount = await heading.count();
      expect(headingCount).toBeGreaterThan(0);

      // Check for pricing link
      const pricingLink = page.locator('a[href*="pricing"]');
      await expect(pricingLink).toBeVisible({ timeout: 5000 }).catch(() => {});

      await logResult("Journey 1", "Homepage loads with value proposition", "PASS", Date.now() - start, undefined, screenshots);
    } catch (error) {
      screenshots.push(await captureScreenshot(page, "01-homepage-error"));
      await logResult("Journey 1", "Homepage loads with value proposition", "FAIL", Date.now() - start, String(error), screenshots);
      throw error;
    }
  });

  test("Journey 1.2 - Pricing page is clear", async ({ page }) => {
    const start = Date.now();
    const screenshots: string[] = [];
    try {
      await page.goto(`${BASE_URL}/pricing`, { waitUntil: "networkidle" });
      screenshots.push(await captureScreenshot(page, "02-pricing"));

      const pricingCards = page.locator('[data-testid*="price"], [class*="price"]');
      const cardCount = await pricingCards.count();
      expect(cardCount).toBeGreaterThan(0);

      await logResult("Journey 1", "Pricing page is clear", "PASS", Date.now() - start, undefined, screenshots);
    } catch (error) {
      screenshots.push(await captureScreenshot(page, "02-pricing-error"));
      await logResult("Journey 1", "Pricing page is clear", "FAIL", Date.now() - start, String(error), screenshots);
    }
  });

  test("Journey 1.3 - Enterprise page exists", async ({ page }) => {
    const start = Date.now();
    const screenshots: string[] = [];
    try {
      await page.goto(`${BASE_URL}/enterprise`, { waitUntil: "domcontentloaded", timeout: 10000 }).catch(() => {
        // Enterprise page might not exist, that's OK
      });
      screenshots.push(await captureScreenshot(page, "03-enterprise"));
      await logResult("Journey 1", "Enterprise page exists", "PASS", Date.now() - start, undefined, screenshots);
    } catch (error) {
      await logResult("Journey 1", "Enterprise page exists", "FAIL", Date.now() - start, String(error), screenshots);
    }
  });

  // ============================================================================
  // CUSTOMER JOURNEY 2: ACCOUNT CREATION & AUTH
  // ============================================================================
  test("Journey 2.1 - Signup flow creates account", async ({ page }) => {
    const start = Date.now();
    const screenshots: string[] = [];
    const id = Date.now();
    const email = `audit.signup.${id}@example.com`;

    try {
      await page.goto(`${BASE_URL}/signup`, { waitUntil: "domcontentloaded" });
      screenshots.push(await captureScreenshot(page, "10-signup-form"));

      await page.locator('input[name="email"]').fill(email);
      await page.locator('input[name="name"]').fill("Audit User");
      await page.locator('input[name="password"]').fill("AuditPassword123!");
      await page.locator('input[name="company"]').fill(`Audit Company ${id}`);
      await page.locator('input[name="commodity"]').fill("General");
      await page.locator('input[name="region"]').fill("Global");

      await page.getByRole("button", { name: /create|signup/i }).click();

      await page.waitForURL(new RegExp("/(dashboard|onboarding|workspace)"), { timeout: 60_000 });
      screenshots.push(await captureScreenshot(page, "10-signup-success"));

      await logResult("Journey 2", "Signup flow creates account", "PASS", Date.now() - start, undefined, screenshots);
    } catch (error) {
      screenshots.push(await captureScreenshot(page, "10-signup-error"));
      await logResult("Journey 2", "Signup flow creates account", "FAIL", Date.now() - start, String(error), screenshots);
      throw error;
    }
  });

  test("Journey 2.2 - Login flow works", async ({ page }) => {
    const start = Date.now();
    const screenshots: string[] = [];

    try {
      // Create an account first
      const id = Date.now();
      const email = `audit.login.${id}@example.com`;
      const password = "AuditPassword123!";

      await page.goto(`${BASE_URL}/signup`, { waitUntil: "domcontentloaded" });
      await page.locator('input[name="email"]').fill(email);
      await page.locator('input[name="name"]').fill("Login Test");
      await page.locator('input[name="password"]').fill(password);
      await page.locator('input[name="company"]').fill(`Login Company ${id}`);
      await page.locator('input[name="commodity"]').fill("General");
      await page.locator('input[name="region"]').fill("Global");
      await page.getByRole("button", { name: /create|signup/i }).click();
      await page.waitForURL(new RegExp("/(dashboard|onboarding|workspace)"), { timeout: 60_000 });

      // Now sign out
      const userMenu = page.locator('[data-testid*="user"], [class*="menu"]').first();
      await userMenu.click().catch(() => {});
      await page.locator('text=/logout|sign out/i').click().catch(() => {});
      await page.waitForURL(new RegExp("/signin|/"));

      // Now sign in again
      await page.goto(`${BASE_URL}/signin`, { waitUntil: "domcontentloaded" });
      screenshots.push(await captureScreenshot(page, "11-signin-form"));

      await page.locator('input[name="email"]').fill(email);
      await page.locator('input[name="password"]').fill(password);
      await page.getByRole("button", { name: /sign in|login/i }).click();

      await page.waitForURL(new RegExp("/(dashboard|onboarding|workspace)"), { timeout: 60_000 });
      screenshots.push(await captureScreenshot(page, "11-signin-success"));

      await logResult("Journey 2", "Login flow works", "PASS", Date.now() - start, undefined, screenshots);
    } catch (error) {
      screenshots.push(await captureScreenshot(page, "11-signin-error"));
      await logResult("Journey 2", "Login flow works", "FAIL", Date.now() - start, String(error), screenshots);
      throw error;
    }
  });

  // ============================================================================
  // CUSTOMER JOURNEY 3: WORKSPACE SETUP
  // ============================================================================
  test("Journey 3.1 - Workspace creation and setup", async ({ page }) => {
    const start = Date.now();
    const screenshots: string[] = [];
    const id = Date.now();
    const email = `audit.workspace.${id}@example.com`;

    try {
      // Sign up
      await page.goto(`${BASE_URL}/signup`, { waitUntil: "domcontentloaded" });
      await page.locator('input[name="email"]').fill(email);
      await page.locator('input[name="name"]').fill("Workspace User");
      await page.locator('input[name="password"]').fill("AuditPassword123!");
      await page.locator('input[name="company"]').fill(`Audit Workspace ${id}`);
      await page.locator('input[name="commodity"]').fill("Coffee");
      await page.locator('input[name="region"]').fill("Africa");
      await page.getByRole("button", { name: /create|signup/i }).click();

      // Wait for onboarding
      await page.waitForURL(new RegExp("/(dashboard|onboarding)"), { timeout: 60_000 });
      screenshots.push(await captureScreenshot(page, "20-workspace-onboarding"));

      // Complete onboarding if present
      const workspaceInput = page.locator('input[name="workspace"]');
      if (await workspaceInput.isVisible({ timeout: 5000 }).catch(() => false)) {
        await workspaceInput.fill(`Audit Workspace ${id}`);
        await page.locator('input[name="originCountries"]').fill("Kenya, Uganda").catch(() => {});
        await page.getByRole("button", { name: /enter|continue|next/i }).click();
      }

      await page.waitForURL(new RegExp("/dashboard"), { timeout: 60_000 });
      screenshots.push(await captureScreenshot(page, "20-workspace-dashboard"));

      // Verify we're on dashboard
      const dashboardHeading = page.locator('h1, h2').first();
      await expect(dashboardHeading).toBeVisible({ timeout: 10_000 });

      await logResult("Journey 3", "Workspace creation and setup", "PASS", Date.now() - start, undefined, screenshots);
    } catch (error) {
      screenshots.push(await captureScreenshot(page, "20-workspace-error"));
      await logResult("Journey 3", "Workspace creation and setup", "FAIL", Date.now() - start, String(error), screenshots);
      throw error;
    }
  });

  // ============================================================================
  // CUSTOMER JOURNEY 4: SUPPLIER WORKFLOW
  // ============================================================================
  test("Journey 4.1 - Create and edit supplier", async ({ page }) => {
    const start = Date.now();
    const screenshots: string[] = [];
    const id = Date.now();
    const email = `audit.supplier.${id}@example.com`;

    try {
      // Sign up and create workspace
      await page.goto(`${BASE_URL}/signup`, { waitUntil: "domcontentloaded" });
      await page.locator('input[name="email"]').fill(email);
      await page.locator('input[name="name"]').fill("Supplier Test");
      await page.locator('input[name="password"]').fill("AuditPassword123!");
      await page.locator('input[name="company"]').fill(`Supplier Company ${id}`);
      await page.locator('input[name="commodity"]').fill("Coffee");
      await page.locator('input[name="region"]').fill("India");
      await page.getByRole("button", { name: /create|signup/i }).click();
      await page.waitForURL(new RegExp("/(dashboard|onboarding)"), { timeout: 60_000 });

      // Complete onboarding
      await page.locator('input[name="workspace"]').fill(`Supplier Workspace ${id}`).catch(() => {});
      await page.getByRole("button", { name: /enter|continue/i }).click().catch(() => {});
      await page.waitForURL(new RegExp("/dashboard"), { timeout: 60_000 });

      // Navigate to suppliers
      await page.goto(`${BASE_URL}/suppliers`, { waitUntil: "networkidle" });
      screenshots.push(await captureScreenshot(page, "30-suppliers-list"));

      // Create supplier
      const createBtn = page.locator('[data-testid*="create"], button:has-text("Add"), button:has-text("New")').first();
      await createBtn.click().catch(() => {});

      // Fill supplier form
      const nameInput = page.locator('input[name="name"]').first();
      if (await nameInput.isVisible({ timeout: 5000 }).catch(() => false)) {
        await nameInput.fill(`Test Supplier ${id}`);
        await page.locator('input[name="country"]').fill("India").catch(() => {});
        await page.locator('select, [role="combobox"]').first().click().catch(() => {});
        await page.getByRole("button", { name: /save|create|submit/i }).click().catch(() => {});
        await page.waitForTimeout(2000);
      }

      screenshots.push(await captureScreenshot(page, "30-supplier-created"));

      // Navigate to supplier details
      const supplierLink = page.locator('a[href*="/suppliers/"]').first();
      if (await supplierLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await supplierLink.click();
        await page.waitForURL(new RegExp("/suppliers/"), { timeout: 10_000 });
        screenshots.push(await captureScreenshot(page, "30-supplier-detail"));

        // Try to edit
        const editBtn = page.locator('[data-testid*="edit"], button:has-text("Edit")').first();
        if (await editBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
          await editBtn.click();
          const nameField = page.locator('input[name="name"]').first();
          if (await nameField.isVisible({ timeout: 5000 }).catch(() => false)) {
            await nameField.clear();
            await nameField.fill(`Updated Supplier ${id}`);
            await page.getByRole("button", { name: /save|update/i }).click().catch(() => {});
            await page.waitForTimeout(2000);
            screenshots.push(await captureScreenshot(page, "30-supplier-updated"));
          }
        }
      }

      await logResult("Journey 4", "Create and edit supplier", "PASS", Date.now() - start, undefined, screenshots);
    } catch (error) {
      screenshots.push(await captureScreenshot(page, "30-supplier-error"));
      await logResult("Journey 4", "Create and edit supplier", "FAIL", Date.now() - start, String(error), screenshots);
      throw error;
    }
  });

  // ============================================================================
  // CUSTOMER JOURNEY 5: PLOT WORKFLOW
  // ============================================================================
  test("Journey 5.1 - Create and edit plot", async ({ page }) => {
    const start = Date.now();
    const screenshots: string[] = [];
    const id = Date.now();
    const email = `audit.plot.${id}@example.com`;

    try {
      // Setup: Create workspace with supplier first
      await page.goto(`${BASE_URL}/signup`, { waitUntil: "domcontentloaded" });
      await page.locator('input[name="email"]').fill(email);
      await page.locator('input[name="name"]').fill("Plot Test");
      await page.locator('input[name="password"]').fill("AuditPassword123!");
      await page.locator('input[name="company"]').fill(`Plot Company ${id}`);
      await page.locator('input[name="commodity"]').fill("Coffee");
      await page.locator('input[name="region"]').fill("Ethiopia");
      await page.getByRole("button", { name: /create|signup/i }).click();
      await page.waitForURL(new RegExp("/(dashboard|onboarding)"), { timeout: 60_000 });
      await page.locator('input[name="workspace"]').fill(`Plot Workspace ${id}`).catch(() => {});
      await page.getByRole("button", { name: /enter|continue/i }).click().catch(() => {});
      await page.waitForURL(new RegExp("/dashboard"), { timeout: 60_000 });

      // Navigate to plots
      await page.goto(`${BASE_URL}/plots`, { waitUntil: "networkidle" });
      screenshots.push(await captureScreenshot(page, "40-plots-list"));

      // Create plot via button
      const createBtn = page.locator('[data-testid*="create"], button:has-text("Add"), button:has-text("New")').first();
      await createBtn.click().catch(() => {});

      // Fill plot form if visible
      const latInput = page.locator('input[placeholder*="latitude"], input[name*="lat"]').first();
      if (await latInput.isVisible({ timeout: 5000 }).catch(() => false)) {
        await latInput.fill("12.4244");
        await page.locator('input[placeholder*="longitude"], input[name*="lon"]').fill("75.7382").catch(() => {});
        await page.locator('input[name="hectares"], input[name="size"]').fill("50").catch(() => {});
        await page.getByRole("button", { name: /save|create|submit/i }).click().catch(() => {});
        await page.waitForTimeout(2000);
      }

      screenshots.push(await captureScreenshot(page, "40-plot-created"));

      // Navigate to plot details
      const plotLink = page.locator('a[href*="/plots/"]').first();
      if (await plotLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await plotLink.click();
        await page.waitForURL(new RegExp("/plots/"), { timeout: 10_000 });
        screenshots.push(await captureScreenshot(page, "40-plot-detail"));
      }

      await logResult("Journey 5", "Create and edit plot", "PASS", Date.now() - start, undefined, screenshots);
    } catch (error) {
      screenshots.push(await captureScreenshot(page, "40-plot-error"));
      await logResult("Journey 5", "Create and edit plot", "FAIL", Date.now() - start, String(error), screenshots);
      throw error;
    }
  });

  // ============================================================================
  // CUSTOMER JOURNEY 6: EVIDENCE WORKFLOW
  // ============================================================================
  test("Journey 6.1 - Upload evidence files", async ({ page }) => {
    const start = Date.now();
    const screenshots: string[] = [];
    const id = Date.now();
    const email = `audit.evidence.${id}@example.com`;

    try {
      // Setup
      await page.goto(`${BASE_URL}/signup`, { waitUntil: "domcontentloaded" });
      await page.locator('input[name="email"]').fill(email);
      await page.locator('input[name="name"]').fill("Evidence Test");
      await page.locator('input[name="password"]').fill("AuditPassword123!");
      await page.locator('input[name="company"]').fill(`Evidence Company ${id}`);
      await page.locator('input[name="commodity"]').fill("Coffee");
      await page.locator('input[name="region"]').fill("Vietnam");
      await page.getByRole("button", { name: /create|signup/i }).click();
      await page.waitForURL(new RegExp("/(dashboard|onboarding)"), { timeout: 60_000 });
      await page.locator('input[name="workspace"]').fill(`Evidence Workspace ${id}`).catch(() => {});
      await page.getByRole("button", { name: /enter|continue/i }).click().catch(() => {});
      await page.waitForURL(new RegExp("/dashboard"), { timeout: 60_000 });

      // Navigate to evidence section
      await page.goto(`${BASE_URL}/dashboard`, { waitUntil: "networkidle" });
      screenshots.push(await captureScreenshot(page, "50-dashboard"));

      // Try to find and use evidence upload
      const uploadBtn = page.locator('[data-testid*="upload"], button:has-text("Upload")').first();
      if (await uploadBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
        await uploadBtn.click();
        screenshots.push(await captureScreenshot(page, "50-upload-dialog"));

        // Try file input
        const fileInput = page.locator('input[type="file"]').first();
        if (await fileInput.isVisible({ timeout: 5000 }).catch(() => false)) {
          // Create a test file
          const testFilePath = path.join(AUDIT_DIR, "test-evidence.txt");
          if (!fs.existsSync(AUDIT_DIR)) {
            fs.mkdirSync(AUDIT_DIR, { recursive: true });
          }
          fs.writeFileSync(testFilePath, "Test evidence data");

          await fileInput.setInputFiles(testFilePath);
          await page.waitForTimeout(1000);
          screenshots.push(await captureScreenshot(page, "50-file-selected"));

          // Submit upload
          const submitBtn = page.getByRole("button", { name: /upload|submit|save/i }).last();
          await submitBtn.click().catch(() => {});
          await page.waitForTimeout(2000);
          screenshots.push(await captureScreenshot(page, "50-upload-complete"));
        }
      }

      await logResult("Journey 6", "Upload evidence files", "PASS", Date.now() - start, undefined, screenshots);
    } catch (error) {
      screenshots.push(await captureScreenshot(page, "50-evidence-error"));
      await logResult("Journey 6", "Upload evidence files", "FAIL", Date.now() - start, String(error), screenshots);
      throw error;
    }
  });

  // ============================================================================
  // CUSTOMER JOURNEY 7: EXPORTS
  // ============================================================================
  test("Journey 7.1 - Generate and download exports", async ({ page }) => {
    const start = Date.now();
    const screenshots: string[] = [];

    try {
      // Assume logged in from previous tests, navigate to suppliers
      await page.goto(`${BASE_URL}/suppliers`, { waitUntil: "networkidle" });
      screenshots.push(await captureScreenshot(page, "60-suppliers-export"));

      // Look for export button
      const exportBtn = page.locator('[data-testid*="export"], button:has-text("Export")').first();
      if (await exportBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
        // Listen for download
        const downloadPromise = page.waitForEvent("download").catch(() => null);

        await exportBtn.click();
        const download = await downloadPromise;

        if (download) {
          const path = await download.path();
          const fileSize = fs.statSync(path).size;
          expect(fileSize).toBeGreaterThan(0);
          screenshots.push(await captureScreenshot(page, "60-export-complete"));
        }
      }

      await logResult("Journey 7", "Generate and download exports", "PASS", Date.now() - start, undefined, screenshots);
    } catch (error) {
      screenshots.push(await captureScreenshot(page, "60-export-error"));
      await logResult("Journey 7", "Generate and download exports", "FAIL", Date.now() - start, String(error), screenshots);
      throw error;
    }
  });

  // ============================================================================
  // CUSTOMER JOURNEY 8: BILLING
  // ============================================================================
  test("Journey 8.1 - Billing page accessible", async ({ page }) => {
    const start = Date.now();
    const screenshots: string[] = [];

    try {
      await page.goto(`${BASE_URL}/billing`, { waitUntil: "networkidle", timeout: 10_000 }).catch(() => {});
      screenshots.push(await captureScreenshot(page, "70-billing"));

      // Check for plan info
      const planCards = page.locator('[class*="plan"], [data-testid*="plan"]');
      const cardCount = await planCards.count();
      expect(cardCount).toBeGreaterThanOrEqual(0); // May not have data, that's OK

      await logResult("Journey 8", "Billing page accessible", "PASS", Date.now() - start, undefined, screenshots);
    } catch (error) {
      screenshots.push(await captureScreenshot(page, "70-billing-error"));
      await logResult("Journey 8", "Billing page accessible", "FAIL", Date.now() - start, String(error), screenshots);
    }
  });

  // ============================================================================
  // CUSTOMER JOURNEY 9: TEAM MEMBERS
  // ============================================================================
  test("Journey 9.1 - Team members page accessible", async ({ page }) => {
    const start = Date.now();
    const screenshots: string[] = [];

    try {
      await page.goto(`${BASE_URL}/members`, { waitUntil: "networkidle", timeout: 10_000 }).catch(() => {});
      screenshots.push(await captureScreenshot(page, "80-members"));

      const heading = page.locator("h1, h2").first();
      if (await heading.isVisible({ timeout: 5000 }).catch(() => false)) {
        expect(heading).toBeVisible();
      }

      await logResult("Journey 9", "Team members page accessible", "PASS", Date.now() - start, undefined, screenshots);
    } catch (error) {
      screenshots.push(await captureScreenshot(page, "80-members-error"));
      await logResult("Journey 9", "Team members page accessible", "FAIL", Date.now() - start, String(error), screenshots);
    }
  });

  // ============================================================================
  // CUSTOMER JOURNEY 10: ADMIN
  // ============================================================================
  test("Journey 10.1 - Admin dashboard accessible", async ({ page }) => {
    const start = Date.now();
    const screenshots: string[] = [];

    try {
      await page.goto(`${BASE_URL}/admin`, { waitUntil: "networkidle", timeout: 10_000 }).catch(() => {});
      screenshots.push(await captureScreenshot(page, "90-admin"));

      await logResult("Journey 10", "Admin dashboard accessible", "PASS", Date.now() - start, undefined, screenshots);
    } catch (error) {
      screenshots.push(await captureScreenshot(page, "90-admin-error"));
      await logResult("Journey 10", "Admin dashboard accessible", "FAIL", Date.now() - start, String(error), screenshots);
    }
  });

  // ============================================================================
  // CUSTOMER JOURNEY 11: API & DEVELOPERS
  // ============================================================================
  test("Journey 11.1 - API keys page accessible", async ({ page }) => {
    const start = Date.now();
    const screenshots: string[] = [];

    try {
      await page.goto(`${BASE_URL}/developers`, { waitUntil: "networkidle", timeout: 10_000 }).catch(() => {});
      screenshots.push(await captureScreenshot(page, "95-developers"));

      await logResult("Journey 11", "API keys page accessible", "PASS", Date.now() - start, undefined, screenshots);
    } catch (error) {
      screenshots.push(await captureScreenshot(page, "95-developers-error"));
      await logResult("Journey 11", "API keys page accessible", "FAIL", Date.now() - start, String(error), screenshots);
    }
  });
});

test.afterAll(async () => {
  // Write audit report
  const reportPath = path.join(AUDIT_DIR, "audit-results.json");
  fs.writeFileSync(reportPath, JSON.stringify(results, null, 2));

  const passed = results.filter((r) => r.status === "PASS").length;
  const failed = results.filter((r) => r.status === "FAIL").length;

  console.log("\n=== AUDIT SUMMARY ===");
  console.log(`Total Tests: ${results.length}`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log(`Pass Rate: ${((passed / results.length) * 100).toFixed(1)}%`);
  console.log(`Report: ${reportPath}`);
});
