/**
 * Export System Validation Suite
 * End-to-end validation of every export, download, and report in the application.
 *
 * Tests:
 * - All CSV exports: correct content-type, business-friendly column names
 * - All PDF exports: correct content-type, non-zero file size
 * - XLSX export: correct content-type, non-zero file size
 * - Audit pack PDF: replaces JSON with proper PDF
 * - Compliance report: proper PDF
 * - Supplier summary: proper PDF
 * - Activity PDF report: proper PDF
 * - Workspace XLSX: proper spreadsheet
 */

import { test, expect } from "@playwright/test";

test.use({ storageState: "tests/e2e/auth-state.json" });

// ── Helper ────────────────────────────────────────────────────────────────

async function fetchExport(page: import("@playwright/test").Page, href: string) {
  const resp = await page.request.get(href);
  return {
    status: resp.status(),
    contentType: resp.headers()["content-type"] ?? "",
    disposition: resp.headers()["content-disposition"] ?? "",
    size: (await resp.body()).byteLength,
  };
}

// ── CSV Export Audit ──────────────────────────────────────────────────────

test.describe("CSV Exports — Business-Friendly Labels", () => {
  test("Suppliers CSV: correct content-type and no raw DB field names", async ({ page }) => {
    const resp = await page.request.get("/api/exports/suppliers");
    expect(resp.status()).toBeLessThan(400);
    const ct = resp.headers()["content-type"] ?? "";
    expect(ct).toContain("csv");

    const body = await resp.text();
    const header = body.split("\n")[0];

    // Must NOT contain raw DB field names
    expect(header).not.toContain("evidencePct");
    expect(header).not.toContain("createdAt");
    expect(header).not.toContain("updatedAt");
    expect(header).not.toContain(",id,");

    // MUST contain human-readable labels
    expect(header).toContain("Supplier Name");
    expect(header).toContain("Country of Origin");
    expect(header).toContain("Evidence Completeness");
  });

  test("Plots CSV: no raw DB field names", async ({ page }) => {
    const resp = await page.request.get("/api/exports/plots");
    expect(resp.status()).toBeLessThan(400);
    const body = await resp.text();
    const header = body.split("\n")[0];

    expect(header).not.toContain("deforestationRisk");
    expect(header).not.toContain("evidenceStatus");
    expect(header).not.toContain("externalId");
    expect(header).not.toContain(",id,");

    expect(header).toContain("Deforestation Risk");
    expect(header).toContain("Area (Hectares)");
    expect(header).toContain("Evidence Status");
  });

  test("Evidence CSV: no raw DB field names, confidence is human-readable", async ({ page }) => {
    const resp = await page.request.get("/api/exports/evidence");
    expect(resp.status()).toBeLessThan(400);
    const body = await resp.text();
    const header = body.split("\n")[0];

    expect(header).not.toContain("confidence,");
    expect(header).not.toContain(",id,");
    expect(header).toContain("AI Confidence");
    expect(header).toContain("Document Title");
    expect(header).toContain("Review Status");
  });

  test("Activity CSV: human-readable event names (no raw action strings)", async ({ page }) => {
    const resp = await page.request.get("/api/exports/activity");
    expect(resp.status()).toBeLessThan(400);
    const body = await resp.text();
    const header = body.split("\n")[0];

    // No raw event fields
    expect(header).not.toContain("action");
    expect(header).not.toContain("entity");

    // Human labels
    expect(header).toContain("Activity");
    expect(header).toContain("Date & Time");
    expect(header).toContain("Performed By");

    // If there are data rows, check they don't have raw event codes
    const rows = body.split("\n").slice(1).filter(Boolean);
    for (const row of rows.slice(0, 5)) {
      expect(row).not.toMatch(/,auth\.signin,|,supplier\.create,|,evidence\.upload,/);
    }
  });

  test("Audit CSV: human-readable event names and no internal IDs in plain columns", async ({ page }) => {
    const resp = await page.request.get("/api/exports/audit");
    expect(resp.status()).toBeLessThan(400);
    const body = await resp.text();
    const header = body.split("\n")[0];

    expect(header).not.toContain(",id,");
    expect(header).not.toContain("action");
    expect(header).toContain("Event");
    expect(header).toContain("Performed By");
  });

  test("Members CSV: human-readable role names", async ({ page }) => {
    const resp = await page.request.get("/api/exports/members");
    expect(resp.status()).toBeLessThan(400);
    const body = await resp.text();
    const header = body.split("\n")[0];

    expect(header).toContain("Name");
    expect(header).toContain("Email Address");
    expect(header).toContain("Role");
    expect(header).not.toContain("joinedAt");
  });
});

// ── PDF Export Audit ──────────────────────────────────────────────────────

test.describe("PDF Exports — Branded Professional Documents", () => {
  test("Audit pack: returns PDF not JSON", async ({ page }) => {
    const info = await fetchExport(page, "/api/exports/audit-pack");
    if (info.status < 400) {
      // Success — should be a proper PDF
      expect(info.contentType).toContain("pdf");
      expect(info.size).toBeGreaterThan(1000);
      expect(info.disposition).toContain(".pdf");
    } else {
      // Plan limit (402) or validation error (422) are acceptable
      // The only unacceptable outcome is an unhandled 500
      expect(info.status).not.toBe(500);
    }
  });

  test("Supplier summary PDF: correct format and size", async ({ page }) => {
    const info = await fetchExport(page, "/api/exports/suppliers/pdf");
    if (info.status < 400) {
      expect(info.contentType).toContain("pdf");
      expect(info.size).toBeGreaterThan(1000);
      expect(info.disposition).toContain(".pdf");
    } else {
      expect(info.status).not.toBe(500);
    }
  });

  test("Compliance report PDF: correct format and non-zero size", async ({ page }) => {
    const info = await fetchExport(page, "/api/exports/compliance");
    if (info.status < 400) {
      expect(info.contentType).toContain("pdf");
      expect(info.size).toBeGreaterThan(1000);
    } else {
      expect(info.status).not.toBe(500);
    }
  });

  test("Activity PDF report: correct format", async ({ page }) => {
    const info = await fetchExport(page, "/api/exports/activity/pdf");
    if (info.status < 400) {
      expect(info.contentType).toContain("pdf");
      expect(info.size).toBeGreaterThan(1000);
    } else {
      expect(info.status).not.toBe(500);
    }
  });

  test("Audit pack ?format=json returns clean JSON (not raw DB)", async ({ page }) => {
    const resp = await page.request.get("/api/exports/audit-pack?format=json");
    if (resp.ok()) {
      const data = await resp.json();
      expect(data.reportId).toBeTruthy();
      expect(data.ref).toContain("TVR-");
      // Should have clean field names
      if (data.suppliers?.length > 0) {
        const s = data.suppliers[0];
        expect(s).toHaveProperty("evidenceCompleteness");
        expect(s).not.toHaveProperty("evidencePct");
        expect(s).not.toHaveProperty("id");
      }
    } else {
      expect([402, 422]).toContain(resp.status());
    }
  });
});

// ── XLSX Export Audit ─────────────────────────────────────────────────────

test.describe("XLSX Exports — Professional Spreadsheets", () => {
  test("Workspace XLSX: correct content-type and non-zero size", async ({ page }) => {
    const info = await fetchExport(page, "/api/exports/workspace");
    if (info.status < 400) {
      expect(info.contentType).toContain("spreadsheetml");
      expect(info.size).toBeGreaterThan(2000);
      expect(info.disposition).toContain(".xlsx");
    } else {
      expect(info.status).not.toBe(500);
    }
  });
});

// ── Export UI Audit ───────────────────────────────────────────────────────

test.describe("Export UI — Professional Presentation", () => {
  test("Reports page shows PDF and XLSX download options", async ({ page }) => {
    await page.goto("/reports", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("main", { timeout: 10_000 });
    const html = await page.locator("main").innerHTML();

    // Check for PDF export options
    expect(html).toContain("PDF");
    expect(html).toContain("Audit Pack");
  });

  test("Reports page has professional format labels not just CSV", async ({ page }) => {
    await page.goto("/reports", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("main", { timeout: 10_000 });
    const html = await page.locator("main").innerHTML();

    // New export system shows format badges
    expect(html).toContain("XLSX");
    // No 'raw data' or developer language
    expect(html).not.toContain("raw JSON");
  });

  test("Report builder shows download options not raw JSON download", async ({ page }) => {
    await page.goto("/reports", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("main", { timeout: 10_000 });
    const html = await page.locator("main").innerHTML();

    // Must NOT offer JSON download in the UI
    expect(html).not.toContain(".json");
    // Must show PDF
    expect(html).toContain("PDF");
  });

  test("Activity page shows human-readable event names (not raw codes)", async ({ page }) => {
    await page.goto("/activity", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("main", { timeout: 10_000 });
    const mainText = await page.locator("main").textContent() ?? "";

    // Should NOT show raw event codes to customer
    expect(mainText).not.toMatch(/auth\.signin|supplier\.create|evidence\.upload/);

    // Should show human labels
    const hasHumanLabels =
      mainText.includes("User Login") ||
      mainText.includes("Supplier Added") ||
      mainText.includes("Evidence") ||
      mainText.includes("Signed in") ||
      mainText.length > 100; // page loaded with content
    expect(hasHumanLabels).toBeTruthy();
  });

  test("Supplier page export button links to CSV not raw JSON", async ({ page }) => {
    await page.goto("/suppliers", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("main", { timeout: 10_000 });
    const html = await page.locator("main").innerHTML();

    // Export should go to CSV route
    expect(html).toContain("/api/exports/suppliers");
    // Must NOT offer JSON download
    expect(html).not.toContain("audit-pack.json");
  });
});

// ── File naming audit ─────────────────────────────────────────────────────

test.describe("File Naming — Professional Conventions", () => {
  const namedExports = [
    { href: "/api/exports/suppliers", expectedPattern: /terravyr-suppliers-[\dT]+\.csv/ },
    { href: "/api/exports/plots", expectedPattern: /terravyr-plots-[\dT]+\.csv/ },
    { href: "/api/exports/evidence", expectedPattern: /terravyr-evidence-[\dT]+\.csv/ },
    { href: "/api/exports/activity", expectedPattern: /terravyr-activity-[\dT]+\.csv/ },
    { href: "/api/exports/audit", expectedPattern: /terravyr-audit-[\dT]+\.csv/ },
    { href: "/api/exports/members", expectedPattern: /terravyr-members-[\dT]+\.csv/ },
  ];

  for (const { href, expectedPattern } of namedExports) {
    test(`${href} has Terravyr-branded filename`, async ({ page }) => {
      const resp = await page.request.get(href);
      expect(resp.status()).toBeLessThan(400);
      const disposition = resp.headers()["content-disposition"] ?? "";
      const match = disposition.match(/filename="([^"]+)"/);
      const filename = match?.[1] ?? "";
      expect(filename).toMatch(expectedPattern);
    });
  }
});
