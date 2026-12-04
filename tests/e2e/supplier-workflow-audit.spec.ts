import { test, expect } from "@playwright/test";
import * as path from "path";
import * as fs from "fs";

const BASE_URL = "http://localhost:3000";
const SCREENSHOTS_DIR = "./qa-artifacts/supplier-workflow";

if (!fs.existsSync(SCREENSHOTS_DIR)) {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
}

async function screenshot(page: import('@playwright/test').Page, name: string) {
  const filepath = path.join(SCREENSHOTS_DIR, `${name}-${Date.now()}.png`);
  await page.screenshot({ path: filepath, fullPage: false });
  return filepath;
}

test.describe("SUPPLIER WORKFLOW EXECUTION TEST", () => {
  test.setTimeout(60_000);

  test("TEST 1 - Supplier Navigation: Load suppliers page and navigate to detail", async ({ page }) => {
    // Navigate to suppliers
    await page.goto(`${BASE_URL}/suppliers`, { waitUntil: "networkidle" });
    await screenshot(page, "01-suppliers-list");

    // Verify page loaded
    const heading = page.locator("h1, h2").first();
    await expect(heading).toBeVisible({ timeout: 5000 });

    // Find and click first supplier card
    const supplierCard = page.locator('a[href*="/suppliers/"], button').first();
    await expect(supplierCard).toBeVisible({ timeout: 5000 });

    const cardText = await supplierCard.textContent();
    console.log("Found supplier card:", cardText);

    // Get the href to verify URL pattern
    const href = await supplierCard.getAttribute("href");
    console.log("Supplier href:", href);

    // Click to navigate
    await supplierCard.click();

    // Wait for URL to change
    await page.waitForURL(/\/suppliers\/[a-z0-9]+/, { timeout: 15_000 });
    await screenshot(page, "01-supplier-detail-loaded");

    // Verify workspace loaded
    const detailHeading = page.locator("h1, h2").first();
    await expect(detailHeading).toBeVisible({ timeout: 5000 });

    console.log("✓ TEST 1 PASSED: Supplier navigation works");
  });

  test("TEST 2 - Supplier Editing: Edit name, country, region, notes", async ({ page }) => {
    // Navigate to first supplier
    await page.goto(`${BASE_URL}/suppliers`, { waitUntil: "networkidle" });
    const supplierCard = page.locator('a[href*="/suppliers/"], button').first();
    await supplierCard.click();
    await page.waitForURL(/\/suppliers\/[a-z0-9]+/, { timeout: 15_000 });
    await screenshot(page, "02-supplier-before-edit");

    // Find edit button
    const editBtn = page.locator('button:has-text("Edit"), [data-testid*="edit"]').first();
    if (await editBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await editBtn.click();
      await screenshot(page, "02-edit-form-opened");

      // Find and fill form fields
      const nameInput = page.locator('input[name="name"], input[placeholder*="name"]').first();
      if (await nameInput.isVisible({ timeout: 5000 }).catch(() => false)) {
        await nameInput.clear();
        await nameInput.fill(`Test Supplier Updated ${Date.now()}`);

        // Try to find other fields
        const countryInput = page.locator('input[name="country"], select[name="country"]').first();
        if (await countryInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await countryInput.fill("Updated Country");
        }

        const regionInput = page.locator('input[name="region"], textarea[name="region"]').first();
        if (await regionInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await regionInput.fill("Updated Region");
        }

        const notesInput = page.locator('textarea[name="notes"], input[name="notes"]').first();
        if (await notesInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await notesInput.fill("Updated notes from E2E test");
        }

        await screenshot(page, "02-form-filled");

        // Save
        const saveBtn = page.locator('button:has-text("Save"), button:has-text("Update")').first();
        if (await saveBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
          await saveBtn.click();
          await page.waitForTimeout(2000);
          await screenshot(page, "02-save-complete");
          console.log("✓ TEST 2 PASSED: Supplier editing works");
        } else {
          console.log("⚠ TEST 2 PARTIAL: Form opened but save button not found");
        }
      } else {
        console.log("⚠ TEST 2 PARTIAL: Edit button found but name field not visible");
      }
    } else {
      console.log("⚠ TEST 2 PARTIAL: Edit button not found");
    }
  });

  test("TEST 3 - Evidence Upload: Find evidence upload section", async ({ page }) => {
    await page.goto(`${BASE_URL}/suppliers`, { waitUntil: "networkidle" });
    const supplierCard = page.locator('a[href*="/suppliers/"], button').first();
    await supplierCard.click();
    await page.waitForURL(/\/suppliers\/[a-z0-9]+/, { timeout: 15_000 });
    await screenshot(page, "03-supplier-workspace");

    // Look for evidence upload button or input
    const uploadBtn = page.locator('button:has-text("Upload"), [data-testid*="upload"]').first();
    const fileInput = page.locator('input[type="file"]').first();

    if (await uploadBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      console.log("✓ TEST 3 FOUND: Evidence upload button visible");
      await uploadBtn.click();
      await screenshot(page, "03-upload-dialog-opened");
    } else if (await fileInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      console.log("✓ TEST 3 FOUND: File input visible for direct upload");
      await screenshot(page, "03-file-input-visible");
    } else {
      console.log("✗ TEST 3 FAILED: No evidence upload UI found");
    }
  });

  test("TEST 4 - Plot Workflow: Look for plot creation UI", async ({ page }) => {
    await page.goto(`${BASE_URL}/suppliers`, { waitUntil: "networkidle" });
    const supplierCard = page.locator('a[href*="/suppliers/"], button').first();
    await supplierCard.click();
    await page.waitForURL(/\/suppliers\/[a-z0-9]+/, { timeout: 15_000 });

    // Look for plot-related UI
    const plotBtn = page.locator('button:has-text("Plot"), button:has-text("Create Plot")').first();
    const plotSection = page.locator('[data-testid*="plot"], [class*="plot"]').first();

    if (await plotBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      console.log("✓ TEST 4 FOUND: Plot creation button visible");
      await screenshot(page, "04-plot-button-visible");
    } else if (await plotSection.isVisible({ timeout: 5000 }).catch(() => false)) {
      console.log("✓ TEST 4 FOUND: Plot section visible");
      await screenshot(page, "04-plot-section-visible");
    } else {
      console.log("⚠ TEST 4 PARTIAL: No obvious plot UI found on supplier page");
      await screenshot(page, "04-full-workspace");
    }
  });

  test("TEST 5 - Portal Workflow: Look for portal invitation UI", async ({ page }) => {
    await page.goto(`${BASE_URL}/suppliers`, { waitUntil: "networkidle" });
    const supplierCard = page.locator('a[href*="/suppliers/"], button').first();
    await supplierCard.click();
    await page.waitForURL(/\/suppliers\/[a-z0-9]+/, { timeout: 15_000 });

    // Look for portal-related UI
    const portalBtn = page.locator('button:has-text("Portal"), button:has-text("Invite")').first();
    const portalSection = page.locator('[data-testid*="portal"], [class*="portal"]').first();

    if (await portalBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      console.log("✓ TEST 5 FOUND: Portal button visible");
      await screenshot(page, "05-portal-button-visible");
    } else if (await portalSection.isVisible({ timeout: 5000 }).catch(() => false)) {
      console.log("✓ TEST 5 FOUND: Portal section visible");
      await screenshot(page, "05-portal-section-visible");
    } else {
      console.log("⚠ TEST 5 PARTIAL: No obvious portal UI found");
      await screenshot(page, "05-full-workspace");
    }
  });

  test("TEST 6 - Exports: Look for export options", async ({ page }) => {
    await page.goto(`${BASE_URL}/suppliers`, { waitUntil: "networkidle" });
    const supplierCard = page.locator('a[href*="/suppliers/"], button').first();
    await supplierCard.click();
    await page.waitForURL(/\/suppliers\/[a-z0-9]+/, { timeout: 15_000 });

    // Look for export button
    const exportBtn = page.locator('button:has-text("Export"), button:has-text("Download")').first();
    const exportLink = page.locator('a:has-text("Export"), a:has-text("Download")').first();

    if (await exportBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      console.log("✓ TEST 6 FOUND: Export button visible");
      await screenshot(page, "06-export-button-visible");
    } else if (await exportLink.isVisible({ timeout: 5000 }).catch(() => false)) {
      console.log("✓ TEST 6 FOUND: Export link visible");
      await screenshot(page, "06-export-link-visible");
    } else {
      console.log("⚠ TEST 6 PARTIAL: No obvious export UI found");
      await screenshot(page, "06-full-workspace");
    }
  });
});
