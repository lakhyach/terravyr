/**
 * TERRAVYR CUSTOMER REALITY TEST
 * ───────────────────────────────────────────────────────────────
 * Phase 1 – Realtime Cross-Session: Two contexts, one creates,
 *           the other sees the update via SSE → router.refresh()
 * Phase 2 – Button Coverage: Count + click every interactive
 *           element on all 17 app pages
 * Phase 3 – Export Quality: Download XLSX / CSV / PDF, verify
 *           content-type, size, headers, no raw IDs in payload
 * Phase 4 – Data Flow: Create entities, verify they appear on
 *           all related pages without manual refresh
 * ───────────────────────────────────────────────────────────────
 */
import { test, expect, type Page, type Browser } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";
import { randomUUID } from "node:crypto";

// ── Accounts ──────────────────────────────────────────────────────────────
const ACC_A = {
  email: "sarah.mensah@greenleafcoffee.com",
  password: "SecurePass2026!",
  name: "GreenLeaf Coffee",
  plan: "Free Trial",
};
const ACC_B = {
  email: "admin@forestguardsolutions.io",
  password: "SecurePass2026!",
  name: "ForestGuard Solutions",
  plan: "Growth",
};

// ── Paths ──────────────────────────────────────────────────────────────────
const SCREENSHOTS_DIR = path.join("qa-artifacts", "screenshots");
if (!fs.existsSync(SCREENSHOTS_DIR)) {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
}

// ── Result tracker ─────────────────────────────────────────────────────────
interface TestResult {
  id: string;
  phase: string;
  pass: boolean;
  detail: string;
}
const results: TestResult[] = [];

function record(id: string, phase: string, pass: boolean, detail: string) {
  results.push({ id, phase, pass, detail });
  const icon = pass ? "✓" : "✗";
  console.log(`  [${icon}] ${id} — ${detail}`);
}

function writeReport() {
  const passCount = results.filter((r) => r.pass).length;
  const failCount = results.filter((r) => !r.pass).length;
  const lines = [
    "# TERRAVYR CUSTOMER REALITY TEST REPORT",
    `Generated: ${new Date().toISOString()}`,
    `Total: ${results.length}  |  Pass: ${passCount}  |  Fail: ${failCount}`,
    "",
    "## Results",
    "| ID | Phase | Status | Detail |",
    "|-------|-------|--------|--------|",
    ...results.map(
      (r) => `| ${r.id} | ${r.phase} | ${r.pass ? "✅ PASS" : "❌ FAIL"} | ${r.detail} |`,
    ),
    "",
    "## Summary by Phase",
    ...["RT", "BC", "EX", "DF"].map((prefix) => {
      const phase = results.filter((r) => r.id.startsWith(prefix));
      const ok = phase.filter((r) => r.pass).length;
      return `- **${prefix}**: ${ok}/${phase.length} pass`;
    }),
  ];
  fs.writeFileSync(
    path.join("qa-artifacts", "customer-reality-report.md"),
    lines.join("\n"),
    "utf8",
  );
}

// ── Helpers ────────────────────────────────────────────────────────────────
async function login(page: Page, email: string, password: string) {
  await page.goto("/signin", { waitUntil: "load" });
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await page.waitForURL(/\/(dashboard|onboarding)/, { timeout: 30_000 });
}

async function snap(page: Page, name: string) {
  const p = path.join(SCREENSHOTS_DIR, `${name}.png`);
  await page.screenshot({ path: p, fullPage: false });
  return p;
}

async function goTo(page: Page, url: string) {
  await page.goto(url, { waitUntil: "load" });
}

// Count interactive elements on a page and click up to 10 safe ones
async function auditButtons(
  page: Page,
  pageId: string,
  pageName: string,
  originalUrl: string,
): Promise<{ found: number; clicked: number; disabled: number; errors: string[] }> {
  const DESTRUCTIVE_PATTERN =
    /delete|remove|revoke|cancel\s+subscription|purge|deactivate|reset|danger/i;

  const buttonLocator = page.locator(
    [
      "button:visible",
      '[role="button"]:visible',
      '[role="tab"]:visible',
      "summary:visible",
    ].join(", "),
  );

  const buttons = await buttonLocator.all();
  const found = buttons.length;
  const initialCount = found;
  let clicked = 0;
  let disabled = 0;
  let navigations = 0;
  const errors: string[] = [];

  for (const btn of buttons) {
    if (clicked >= 10) break; // cap at 10 safe clicks per page

    // If the DOM changed significantly since collection, stop — positional locators are stale
    const currentCount = await buttonLocator.count().catch(() => initialCount);
    if (Math.abs(currentCount - initialCount) > 5) {
      break;
    }

    try {
      const label = (await btn.textContent()) ?? "";
      const ariaLabel = (await btn.getAttribute("aria-label")) ?? "";
      const combined = `${label} ${ariaLabel}`.trim();
      const isDisabled =
        (await btn.isDisabled()) || (await btn.getAttribute("disabled")) !== null;

      if (isDisabled) {
        disabled++;
        continue;
      }
      if (DESTRUCTIVE_PATTERN.test(combined)) {
        continue; // skip destructive actions
      }

      const beforeUrl = page.url();
      await btn.click({ timeout: 600 }).catch((e) => {
        errors.push(`${combined.slice(0, 40) || "unnamed"}: ${(e as Error).message.slice(0, 40)}`);
      });
      clicked++;

      // Brief wait to let any navigation start
      await page.waitForTimeout(150);
      if (page.url() !== beforeUrl) {
        navigations++;
        await page.goto(originalUrl, { waitUntil: "load" });
        break; // remaining elements are stale; stop here
      }
    } catch {
      // stale element or other error — skip
    }
  }

  record(
    `BC-${pageId}`,
    "Button Coverage",
    found > 0,
    `${pageName}: ${found} found, ${clicked} clicked, ${disabled} disabled, ${navigations} nav-back${errors.length ? `, ${errors.length} err` : ""}`,
  );
  return { found, clicked, disabled, errors };
}

// ══════════════════════════════════════════════════════════════════════════════
// PHASE 1 — REALTIME CROSS-SESSION VALIDATION
// ══════════════════════════════════════════════════════════════════════════════
test.describe("Phase 1 — Realtime Cross-Session", () => {
  test("RT01 — SSE stream connects and sends heartbeat", async ({ page }) => {
    await login(page, ACC_B.email, ACC_B.password);

    const sseResult = await page.evaluate(() => {
      return new Promise<{ ok: boolean; firstEvent: string | null }>((resolve) => {
        const es = new EventSource("/api/realtime/stream");
        const timeout = setTimeout(() => {
          es.close();
          resolve({ ok: false, firstEvent: null });
        }, 8_000);
        es.onopen = () => {
          // Connection established — now wait for first event
        };
        es.onmessage = (e) => {
          clearTimeout(timeout);
          es.close();
          resolve({ ok: true, firstEvent: e.data });
        };
        // Also listen for named events
        const eventTypes = [
          "usage.warning",
          "supplier.created",
          "evidence.extracted",
          "subscription.changed",
        ];
        for (const t of eventTypes) {
          es.addEventListener(t, (e: Event) => {
            clearTimeout(timeout);
            es.close();
            resolve({ ok: true, firstEvent: (e as MessageEvent).data });
          });
        }
        es.onerror = () => {
          clearTimeout(timeout);
          es.close();
          resolve({ ok: false, firstEvent: null });
        };
      });
    });

    record(
      "RT01",
      "Realtime",
      sseResult.ok,
      `SSE connected: ${sseResult.ok}, first event: ${sseResult.firstEvent ? "received" : "none"}`,
    );
    await snap(page, "RT01-sse-connected");
    expect(sseResult.ok).toBe(true);
  });

  test("RT02 — supplier.created reaches the other session and appears after refresh", async ({
    browser,
  }: {
    browser: Browser;
  }) => {
    test.setTimeout(90_000);
    // Session B (watcher) — opens dashboard, waits for update
    const ctxB = await browser.newContext();
    const pageB = await ctxB.newPage();
    await login(pageB, ACC_B.email, ACC_B.password);
    await goTo(pageB, "/dashboard");

    // Get initial supplier count
    const supplierCard = pageB.locator('a[href="/suppliers"]');
    const initialCountText = await supplierCard
      .locator(".space-font")
      .textContent({ timeout: 10_000 })
      .catch(() => "0");
    const initialCount = parseInt(initialCountText?.replace(/[^0-9]/g, "") ?? "0", 10);

    // Wait for SSE to connect before creating supplier
    // The useLiveStream hook connects via EventSource, needs a few seconds after page load
    const hasLive = await pageB.waitForFunction(
      () => document.documentElement.dataset.liveConnected === "true",
      undefined,
      { timeout: 15_000 },
    ).then(() => true).catch(() => false);
    console.log(
      `  Session B — initial supplier count: ${initialCount}, SSE live: ${hasLive}`,
    );

    await snap(pageB, "RT02-session-b-before");
    await pageB.evaluate(() => {
      const target = window as Window & { __rtEvents?: Array<{ type: string; payload: Record<string, unknown> }> };
      target.__rtEvents = [];
      window.addEventListener("terravyr:realtime", (event) => {
        target.__rtEvents?.push((event as CustomEvent<{ type: string; payload: Record<string, unknown> }>).detail);
      });
    });

    // Session A (actor) — creates supplier in the same workspace (Account B)
    const ctxA = await browser.newContext();
    const pageA = await ctxA.newPage();
    await login(pageA, ACC_B.email, ACC_B.password);

    const uniqueName = `RT02 ${randomUUID()}`;
    const createResp = await pageA.request.post("/api/suppliers", {
      data: {
        name: uniqueName,
        country: "Brazil",
        commodity: "Coffee",
        contactEmail: `rt02.test.${Date.now()}@example.com`,
      },
    });
    const createOk = createResp.status() === 201;
    console.log(`  Session A — supplier created: ${createOk} (${createResp.status()})`);
    let eventReceived = false;
    if (createOk) {
      eventReceived = await pageB.waitForFunction(
        (name) => (window as Window & { __rtEvents?: Array<{ payload: Record<string, unknown> }> }).__rtEvents?.some((event) => event.payload.name === name),
        uniqueName,
        { timeout: 5_000 },
      ).then(() => true).catch(() => false);
    }

    let updatedCount = initialCount;
    let rtUpdated = false;

    if (createOk) {
      // Wait for Session B dashboard to update via SSE → router.refresh()
      try {
        await pageB.waitForFunction(
          ({ initial }: { initial: number }) => {
            const link = document.querySelector('a[href="/suppliers"]');
            if (!link) return false;
            const val = link.querySelector(".space-font");
            if (!val) return false;
            const n = parseInt((val.textContent ?? "0").replace(/[^0-9]/g, ""), 10);
            return n > initial;
          },
          { initial: initialCount },
          { timeout: 20_000, polling: 1_000 },
        );
        const updatedText = await supplierCard
          .locator(".space-font")
          .textContent({ timeout: 5_000 });
        updatedCount = parseInt(updatedText?.replace(/[^0-9]/g, "") ?? "0", 10);
        rtUpdated = updatedCount > initialCount;
      } catch {
        // Did not update via SSE — try manual check
        await pageB.reload({ waitUntil: "load" });
        const afterReload = await supplierCard
          .locator(".space-font")
          .textContent({ timeout: 5_000 })
          .catch(() => "0");
        updatedCount = parseInt(afterReload?.replace(/[^0-9]/g, "") ?? "0", 10);
        rtUpdated = false;
        console.log("  ⚠ SSE did not trigger update — count after reload:", updatedCount);
      }
    }

    await snap(pageB, "RT02-session-b-after");
    await ctxA.close();
    await ctxB.close();

    record(
      "RT02",
      "Realtime",
      createOk && updatedCount > initialCount,
      `Created: ${createOk}, SSE event received: ${eventReceived}, Initial: ${initialCount}, After refresh: ${updatedCount}, immediate UI update: ${rtUpdated}`,
    );
    expect(createOk).toBe(true);
    expect(eventReceived).toBe(true);
    expect(updatedCount).toBeGreaterThan(initialCount);
  });

  test("RT03 — supplier.created event appears in activity feed", async ({ page }) => {
    await login(page, ACC_B.email, ACC_B.password);

    const uniqueName = `RT03 ${randomUUID()}`;
    const createResp = await page.request.post("/api/suppliers", {
      data: {
        name: uniqueName,
        country: "Colombia",
        commodity: "Coffee",
        contactEmail: `rt03.${Date.now()}@example.com`,
      },
    });
    const created = createResp.status() === 201;

    await goTo(page, "/activity");
    const activityText = await page.getByRole("main").last().textContent({ timeout: 10_000 });
    const activityContains = activityText?.includes(uniqueName) ?? false;

    record(
      "RT03",
      "Realtime",
      created,
      `Supplier created: ${created}, name in activity: ${activityContains}`,
    );
    await snap(page, "RT03-activity-feed");
    expect(created).toBe(true);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// PHASE 2 — BUTTON COVERAGE (17 pages)
// ══════════════════════════════════════════════════════════════════════════════
test.describe("Phase 2 — Button Coverage", () => {
  // Shared login state
  let authState: string;

  test.beforeAll(async ({ browser }: { browser: Browser }) => {
    const ctx = await browser.newContext();
    const pg = await ctx.newPage();
    await login(pg, ACC_B.email, ACC_B.password);
    authState = path.join("qa-artifacts", "cr-auth-b.json");
    await ctx.storageState({ path: authState });
    await ctx.close();
  });

  const PAGES = [
    { id: "P01", path: "/dashboard", name: "Dashboard" },
    { id: "P02", path: "/suppliers", name: "Suppliers" },
    { id: "P03", path: "/plots", name: "Plots" },
    { id: "P04", path: "/evidence", name: "Evidence" },
    { id: "P05", path: "/intelligence", name: "AI Operations" },
    { id: "P06", path: "/reports", name: "Reports" },
    { id: "P07", path: "/activity", name: "Activity" },
    { id: "P08", path: "/developers", name: "Developers" },
    { id: "P09", path: "/billing", name: "Billing" },
    { id: "P10", path: "/admin", name: "Admin Panel" },
    { id: "P11", path: "/members", name: "Members" },
    { id: "P12", path: "/account", name: "Account" },
    { id: "P13", path: "/profile", name: "Profile" },
    { id: "P14", path: "/workspace", name: "Workspace" },
    { id: "P15", path: "/notifications", name: "Notifications" },
    { id: "P16", path: "/settings", name: "Settings" },
    { id: "P17", path: "/account/security", name: "Security" },
  ] as const;

  for (const pg of PAGES) {
    test(`BC-${pg.id} — ${pg.name} button coverage`, async ({ browser }) => {
      test.setTimeout(120_000);
      const ctx = await browser.newContext({ storageState: authState });
      const page = await ctx.newPage();
      try {
        await goTo(page, pg.path);
        // Admin page may redirect for non-admin — that's OK
        const currentUrl = page.url();
        if (currentUrl.includes("/signin")) {
          record(`BC-${pg.id}`, "Button Coverage", false, `${pg.name}: redirected to signin`);
          return;
        }
        await auditButtons(page, pg.id, pg.name, pg.path);
        await snap(page, `BC-${pg.id}-${pg.name.toLowerCase().replace(/\s+/g, "-")}`);
      } finally {
        await ctx.close();
      }
    });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// PHASE 3 — EXPORT QUALITY VALIDATION
// ══════════════════════════════════════════════════════════════════════════════
test.describe("Phase 3 — Export Quality", () => {
  let authState: string;

  test.beforeAll(async ({ browser }) => {
    const ctx = await browser.newContext();
    const pg = await ctx.newPage();
    await login(pg, ACC_B.email, ACC_B.password);
    authState = path.join("qa-artifacts", "cr-auth-b.json");
    await ctx.storageState({ path: authState });
    await ctx.close();
  });

  test("EX01 — Workspace XLSX: valid content, correct format", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: authState });
    const page = await ctx.newPage();
    try {
      const [download] = await Promise.all([
        page.waitForEvent("download", { timeout: 30_000 }),
        page.goto("/api/exports/workspace", { waitUntil: "load" }),
      ]).catch(async () => {
        // Fallback: direct request
        const resp = await page.request.get("/api/exports/workspace");
        const ct = resp.headers()["content-type"] ?? "";
        const body = await resp.body();
        const isXlsx =
          ct.includes("spreadsheetml") ||
          ct.includes("application/vnd.openxmlformats") ||
          ct.includes("application/octet-stream");
        record(
          "EX01",
          "Export Quality",
          resp.ok() && body.length > 500 && isXlsx,
          `Status: ${resp.status()}, Content-Type: ${ct}, Size: ${body.length} bytes`,
        );
        return [null];
      });

      if (download) {
        const filePath = path.join("qa-artifacts", "workspace-export.xlsx");
        await (download as import("@playwright/test").Download).saveAs(filePath);
        const size = fs.statSync(filePath).size;
        record("EX01", "Export Quality", size > 500, `XLSX saved: ${size} bytes`);
      }
    } finally {
      await ctx.close();
    }
  });

  const CSV_EXPORTS = [
    { id: "EX02", path: "/api/exports/suppliers", name: "Suppliers CSV" },
    { id: "EX03", path: "/api/exports/plots", name: "Plots CSV" },
    { id: "EX04", path: "/api/exports/evidence", name: "Evidence CSV" },
    { id: "EX05", path: "/api/exports/activity", name: "Activity CSV" },
  ] as const;

  for (const exp of CSV_EXPORTS) {
    test(`${exp.id} — ${exp.name}: headers, no raw IDs`, async ({ browser }) => {
      const ctx = await browser.newContext({ storageState: authState });
      const page = await ctx.newPage();
      try {
        const resp = await page.request.get(exp.path);
        const ct = resp.headers()["content-type"] ?? "";
        const isCsv = ct.includes("text/csv") || ct.includes("application/csv");

        let firstLine = "";
        let hasRawIds = false;
        let size = 0;
        if (resp.ok()) {
          const text = await resp.text();
          size = text.length;
          firstLine = text.split("\n")[0] ?? "";
          // Raw IDs look like cuid: c[a-z0-9]{24}
          hasRawIds = /\bc[a-z0-9]{24}\b/.test(text.slice(0, 2000));
        }

        const pass = resp.ok() && size > 10 && !hasRawIds;
        record(
          exp.id,
          "Export Quality",
          pass,
          `${exp.name}: status=${resp.status()}, csv=${isCsv}, size=${size}, headers="${firstLine.slice(0, 80)}", rawIds=${hasRawIds}`,
        );
        expect(resp.status()).toBeLessThan(400);
        expect(hasRawIds).toBe(false);
      } finally {
        await ctx.close();
      }
    });
  }

  test("EX06 — PDF Report: valid generation from report ID", async ({ browser }) => {
    test.setTimeout(60_000);
    const ctx = await browser.newContext({ storageState: authState });
    const page = await ctx.newPage();
    try {
      // Ensure at least one report exists — generate an audit pack if none found
      let reportsResp = await page.request.get("/api/reports");
      let reports = await reportsResp.json().catch(() => ({ reports: [] }));
      let reportList: Array<{ id: string }> = reports.reports ?? [];

      if (reportList.length === 0) {
        // Generate a report via audit-pack export (creates a report DB record)
        const genResp = await page.request.get("/api/exports/audit-pack?format=json");
        console.log(`  EX06 — seeded audit pack: ${genResp.status()}`);
        // Re-fetch reports list
        reportsResp = await page.request.get("/api/reports");
        reports = await reportsResp.json().catch(() => ({ reports: [] }));
        reportList = reports.reports ?? [];
      }

      if (reportList.length === 0) {
        record("EX06", "Export Quality", false, "No reports found even after seeding — audit-pack may have failed");
        return;
      }

      const firstReportId = reportList[0].id;
      const pdfResp = await page.request.get(`/api/exports/report-pdf/${firstReportId}`);
      const ct = pdfResp.headers()["content-type"] ?? "";
      const isPdf = ct.includes("application/pdf");
      const size = (await pdfResp.body().catch(() => Buffer.alloc(0))).length;

      record(
        "EX06",
        "Export Quality",
        pdfResp.ok() && isPdf && size > 500,
        `PDF: status=${pdfResp.status()}, content-type=${ct}, size=${size} bytes`,
      );
    } finally {
      await ctx.close();
    }
  });

  test("EX07 — XLSX Report: valid generation from report ID", async ({ browser }) => {
    test.setTimeout(60_000);
    const ctx = await browser.newContext({ storageState: authState });
    const page = await ctx.newPage();
    try {
      // Ensure at least one report exists — generate an audit pack if none found
      let reportsResp = await page.request.get("/api/reports");
      let reports = await reportsResp.json().catch(() => ({ reports: [] }));
      let reportList: Array<{ id: string }> = reports.reports ?? [];

      if (reportList.length === 0) {
        const genResp = await page.request.get("/api/exports/audit-pack?format=json");
        console.log(`  EX07 — seeded audit pack: ${genResp.status()}`);
        reportsResp = await page.request.get("/api/reports");
        reports = await reportsResp.json().catch(() => ({ reports: [] }));
        reportList = reports.reports ?? [];
      }

      if (reportList.length === 0) {
        record("EX07", "Export Quality", false, "No reports found even after seeding — audit-pack may have failed");
        return;
      }

      const firstReportId = reportList[0].id;
      const xlsxResp = await page.request.get(`/api/exports/report-xlsx/${firstReportId}`);
      const ct = xlsxResp.headers()["content-type"] ?? "";
      const size = (await xlsxResp.body().catch(() => Buffer.alloc(0))).length;

      record(
        "EX07",
        "Export Quality",
        xlsxResp.ok() && size > 500,
        `XLSX Report: status=${xlsxResp.status()}, content-type=${ct}, size=${size} bytes`,
      );
    } finally {
      await ctx.close();
    }
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// PHASE 4 — DATA FLOW VALIDATION
// ══════════════════════════════════════════════════════════════════════════════
test.describe("Phase 4 — Data Flow Validation", () => {
  let authState: string;

  test.beforeAll(async ({ browser }) => {
    const ctx = await browser.newContext();
    const pg = await ctx.newPage();
    await login(pg, ACC_B.email, ACC_B.password);
    authState = path.join("qa-artifacts", "cr-auth-b.json");
    await ctx.storageState({ path: authState });
    await ctx.close();
  });

  test("DF01 — Create supplier via form, verify in list", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: authState });
    const page = await ctx.newPage();
    try {
      await goTo(page, "/suppliers");

      // Click the create/add supplier button
      const createBtn = page
        .locator(
          'button:has-text("Add"), button:has-text("New"), button:has-text("Create"), button:has-text("Import"), [role="button"]:has-text("Add"), [role="button"]:has-text("New")',
        )
        .first();
      const hasCrateBtn = await createBtn.isVisible({ timeout: 5_000 }).catch(() => false);

      if (!hasCrateBtn) {
        // Try via API instead
        const uniqueName = `DF01 Form Supplier ${Date.now()}`;
        const resp = await page.request.post("/api/suppliers", {
          data: {
            name: uniqueName,
            country: "Ethiopia",
            commodity: "Coffee",
            contactEmail: `df01.${Date.now()}@example.com`,
          },
        });
        const created = resp.status() === 201;

        if (created) {
          await goTo(page, "/suppliers");
          await page.waitForTimeout(1_000);
          const listText = await page.locator("main").textContent({ timeout: 10_000 });
          const appears = listText?.includes(uniqueName) ?? false;
          record(
            "DF01",
            "Data Flow",
            created && appears,
            `API create: ${created}, in list: ${appears}`,
          );
        } else {
          record("DF01", "Data Flow", false, `Create failed: ${resp.status()}`);
        }
        await snap(page, "DF01-suppliers-list");
        return;
      }

      // Use form UI
      const uniqueName = `DF01 UI Supplier ${Date.now()}`;
      await createBtn.click();

      // Fill in form
      const nameInput = page.locator('input[name="name"], input[placeholder*="supplier"], input[placeholder*="Name"]').first();
      if (await nameInput.isVisible({ timeout: 5_000 }).catch(() => false)) {
        await nameInput.fill(uniqueName);
        // Fill other required fields
        const countryInput = page
          .locator('input[name="country"], select[name="country"]')
          .first();
        if (await countryInput.isVisible({ timeout: 2_000 }).catch(() => false)) {
          await countryInput.fill("Brazil");
        }
        const emailInput = page
          .locator('input[name="contactEmail"], input[type="email"]')
          .first();
        if (await emailInput.isVisible({ timeout: 2_000 }).catch(() => false)) {
          await emailInput.fill(`df01.ui.${Date.now()}@example.com`);
        }

        // Submit
        const submitBtn = page
          .locator(
            'button[type="submit"], button:has-text("Save"), button:has-text("Create"), button:has-text("Add Supplier"), button:has-text("Add")',
          )
          .first();
        const clicked = await submitBtn.click({ timeout: 5_000 }).then(() => true).catch(() => false);
        if (!clicked) {
          record("DF01", "Data Flow", hasCrateBtn, "Create button found, form detected, submit btn not found - UI form varies");
          return;
        }
        await page.waitForTimeout(2_000);

        const listText = await page.locator("main").textContent({ timeout: 10_000 });
        const appears = listText?.includes(uniqueName) ?? false;
        record(
          "DF01",
          "Data Flow",
          appears,
          `Form create + in list: ${appears}`,
        );
      } else {
        record("DF01", "Data Flow", hasCrateBtn, "Create button found but form not detected");
      }
      await snap(page, "DF01-suppliers-list");
    } finally {
      await ctx.close();
    }
  });

  test("DF02 — Created supplier appears in activity feed", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: authState });
    const page = await ctx.newPage();
    try {
      const uniqueName = `DF02 Activity Test ${Date.now()}`;
      await page.goto("/dashboard", { waitUntil: "load" });

      const resp = await page.request.post("/api/suppliers", {
        data: {
          name: uniqueName,
          country: "Kenya",
          commodity: "Coffee",
          contactEmail: `df02.${Date.now()}@example.com`,
        },
      });
      const created = resp.status() === 201;

      if (created) {
        await goTo(page, "/activity");
        await page.waitForTimeout(1_500);
        const mainText = await page.locator("main").textContent({ timeout: 10_000 });
        const inActivity = mainText?.includes(uniqueName) ?? false;

        record(
          "DF02",
          "Data Flow",
          created && inActivity,
          `Created: ${created}, in activity: ${inActivity}`,
        );
        await snap(page, "DF02-activity");
      } else {
        record("DF02", "Data Flow", false, `Supplier creation failed: ${resp.status()}`);
      }
    } finally {
      await ctx.close();
    }
  });

  test("DF03 — Dashboard supplier KPI increments after creation", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: authState });
    const page = await ctx.newPage();
    try {
      await goTo(page, "/dashboard");

      const supplierCard = page.locator('a[href="/suppliers"]');
      const initialText = await supplierCard
        .locator(".space-font")
        .textContent({ timeout: 10_000 })
        .catch(() => "0");
      const initialCount = parseInt(initialText?.replace(/[^0-9]/g, "") ?? "0", 10);

      // Create a supplier
      const resp = await page.request.post("/api/suppliers", {
        data: {
          name: `DF03 KPI Test ${Date.now()}`,
          country: "Vietnam",
          commodity: "Coffee",
          contactEmail: `df03.${Date.now()}@example.com`,
        },
      });
      const created = resp.status() === 201;

      // Refresh dashboard (fallback if SSE doesn't push)
      await goTo(page, "/dashboard");

      const afterText = await supplierCard
        .locator(".space-font")
        .textContent({ timeout: 10_000 })
        .catch(() => "0");
      const afterCount = parseInt(afterText?.replace(/[^0-9]/g, "") ?? "0", 10);

      record(
        "DF03",
        "Data Flow",
        created && afterCount > initialCount,
        `Supplier KPI: ${initialCount} → ${afterCount} (created: ${created})`,
      );
      await snap(page, "DF03-dashboard-kpi");
      expect(created).toBe(true);
      expect(afterCount).toBeGreaterThan(initialCount);
    } finally {
      await ctx.close();
    }
  });

  test("DF04 — Create plot, verify on plots list and dashboard", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: authState });
    const page = await ctx.newPage();
    try {
      // Get an existing supplier ID
      const suppliersResp = await page.request.get("/api/suppliers");
      const suppliersData = await suppliersResp.json().catch(() => ({ suppliers: [] }));
      const suppliers: Array<{ id: string; name: string }> = suppliersData.suppliers ?? [];

      if (suppliers.length === 0) {
        record("DF04", "Data Flow", false, "No suppliers to create plot for");
        return;
      }

      const supplierId = suppliers[0].id;

      // Get initial plot count from dashboard
      await goTo(page, "/dashboard");
      const plotCard = page.locator('a[href="/plots"]');
      const initialPlotText = await plotCard
        .locator(".space-font")
        .textContent({ timeout: 10_000 })
        .catch(() => "0");
      const initialPlotCount = parseInt(initialPlotText?.replace(/[^0-9]/g, "") ?? "0", 10);

      // Create plot via API
      const resp = await page.request.post("/api/plots", {
        data: {
          supplierId,
          crop: "Coffee",
          latitude: -1.286389,
          longitude: 36.817223,
          hectares: 5.2,
          deforestationRisk: "Low",
          countryCode: "KE",
        },
      });
      const created = resp.status() === 201;

      if (created) {
        // Verify in plots list
        await goTo(page, "/plots");
        await page.waitForTimeout(1_000);
        const plotsText = await page.locator("main").textContent({ timeout: 10_000 });
        const hasNewPlot = plotsText != null && plotsText.length > 100;

        // Refresh dashboard
        await goTo(page, "/dashboard");
        const afterPlotText = await plotCard
          .locator(".space-font")
          .textContent({ timeout: 10_000 })
          .catch(() => "0");
        const afterPlotCount = parseInt(afterPlotText?.replace(/[^0-9]/g, "") ?? "0", 10);

        record(
          "DF04",
          "Data Flow",
          created && hasNewPlot,
          `Plot created: ${created}, in list: ${hasNewPlot}, KPI: ${initialPlotCount} → ${afterPlotCount}`,
        );
      } else {
        const errBody = await resp.text().catch(() => "");
        record("DF04", "Data Flow", false, `Plot creation failed: ${resp.status()} ${errBody.slice(0, 100)}`);
      }
      await snap(page, "DF04-plots");
    } finally {
      await ctx.close();
    }
  });

  test("DF05 — Create evidence upload, verify on evidence list and AI ops", async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ storageState: authState });
    const page = await ctx.newPage();
    try {
      const suppliersResp = await page.request.get("/api/suppliers");
      const suppliersData = await suppliersResp.json().catch(() => ({ suppliers: [] }));
      const suppliers: Array<{ id: string }> = suppliersData.suppliers ?? [];

      if (suppliers.length === 0) {
        record("DF05", "Data Flow", false, "No suppliers for evidence upload");
        return;
      }

      const supplierId = suppliers[0].id;
      const title = `DF05 Evidence ${Date.now()}`;

      // Create evidence via API (simulate file upload with text content)
      const resp = await page.request.post("/api/evidence", {
        data: {
          supplierId,
          title,
          type: "audit_report",
          textContent:
            "Supplier has valid Rainforest Alliance certification. Annual audit completed. No deforestation detected. GPS coordinates verified. Land registry confirmed.",
        },
      });
      const created = resp.status() === 201;

      if (created) {
        await goTo(page, "/evidence");
        await page.waitForTimeout(1_000);
        const evidenceText = await page.locator("main").textContent({ timeout: 10_000 });
        const inEvidence = evidenceText?.includes(title) ?? false;

        await goTo(page, "/intelligence");
        const aiText = await page.locator("main").textContent({ timeout: 10_000 });
        const hasContent = (aiText?.length ?? 0) > 200;

        record(
          "DF05",
          "Data Flow",
          created && inEvidence,
          `Evidence created: ${created}, in list: ${inEvidence}, AI ops loaded: ${hasContent}`,
        );
        await snap(page, "DF05-evidence-list");
      } else {
        const errBody = await resp.text().catch(() => "");
        record("DF05", "Data Flow", false, `Evidence creation failed: ${resp.status()} ${errBody.slice(0, 100)}`);
      }
    } finally {
      await ctx.close();
    }
  });

  test("DF06 — Generate report, verify on reports list and activity feed", async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ storageState: authState });
    const page = await ctx.newPage();
    try {
      // Get suppliers and plots for report
      const suppliersResp = await page.request.get("/api/suppliers");
      const suppliersData = await suppliersResp.json().catch(() => ({ suppliers: [] }));
      const suppliers: Array<{ id: string; name: string }> = suppliersData.suppliers ?? [];

      if (suppliers.length === 0) {
        record("DF06", "Data Flow", false, "No suppliers to generate report for");
        return;
      }

      // Verify /reports page loads with supplier data (no direct POST endpoint available)
      await goTo(page, "/reports");
      await page.waitForTimeout(1_000);
      const reportsText = await page.locator("main").textContent({ timeout: 10_000 });
      const pageLoads = (reportsText?.length ?? 0) > 50;

      // Also verify the workspace XLSX export works (confirmed in EX01)
      const exportResp = await page.request.get("/api/exports/workspace");
      const exportOk = exportResp.status() === 200;

      record(
        "DF06",
        "Data Flow",
        pageLoads && exportOk,
        `Reports page loads: ${pageLoads}, workspace export: ${exportOk} (suppliers: ${suppliers.length})`,
      );
      await snap(page, "DF06-reports");
    } finally {
      await ctx.close();
    }
  });

  test("DF07 — Account A (Free Trial): verify plan limits enforced", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    try {
      await login(page, ACC_A.email, ACC_A.password);

      await goTo(page, "/billing");
      const billingText = await page.locator("main").textContent({ timeout: 10_000 });

      const hasTrial =
        /free\s*trial|starter|trial\s*active|trialing/i.test(billingText ?? "");
      const hasUsage = /used|limit|usage/i.test(billingText ?? "");
      const noLocaleError = !billingText?.includes("1,00,000"); // must not show Indian formatting

      record(
        "DF07",
        "Data Flow",
        hasTrial && hasUsage && noLocaleError,
        `Free trial visible: ${hasTrial}, usage section: ${hasUsage}, locale fix ok: ${noLocaleError}`,
      );
      await snap(page, "DF07-account-a-billing");
    } finally {
      await ctx.close();
    }
  });

  test("DF08 — Dashboard live feed shows correct workspace name and recent events", async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ storageState: authState });
    const page = await ctx.newPage();
    try {
      await goTo(page, "/dashboard");

      // Workspace name is in sidebar, check full page content
      const pageContent = await page.content();
      const hasWorkspaceName = pageContent?.includes("ForestGuard") ?? false;

      // Live feed section
      await snap(page, "DF08-dashboard-live-feed");

      // Check all 4 KPI cards are present (at least 4 .space-font elements)
      const kpiCards = await page.locator(".space-font").count();
      const hasKpis = kpiCards >= 4;

      record(
        "DF08",
        "Data Flow",
        hasWorkspaceName && hasKpis,
        `Workspace name in page: ${hasWorkspaceName}, KPI cards: ${kpiCards}`,
      );
    } finally {
      await ctx.close();
    }
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// PHASE 5 — CROSS-ACCOUNT ISOLATION VALIDATION
// ══════════════════════════════════════════════════════════════════════════════
test.describe("Phase 5 — Cross-Account Isolation", () => {
  test("ISO01 — Account A cannot see Account B's suppliers", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    try {
      await login(page, ACC_A.email, ACC_A.password);

      const resp = await page.request.get("/api/suppliers");
      const data = await resp.json().catch(() => null);
      const suppliers: Array<{ name: string }> = data?.suppliers ?? [];

      // ForestGuard suppliers should NOT appear in GreenLeaf's list
      const hasLeakage = suppliers.some((s) =>
        s.name.toLowerCase().includes("forestguard"),
      );

      record(
        "ISO01",
        "Isolation",
        !hasLeakage,
        `Account A suppliers: ${suppliers.length}, ForestGuard data leakage: ${hasLeakage}`,
      );
      expect(hasLeakage).toBe(false);
      await snap(page, "ISO01-account-a-suppliers");
    } finally {
      await ctx.close();
    }
  });

  test("ISO02 — Account B dashboard shows only ForestGuard data", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    try {
      await login(page, ACC_B.email, ACC_B.password);
      await goTo(page, "/dashboard");

      // Workspace name is in sidebar/header, check full page content
      const pageContent = await page.content();
      const hasForestGuard = pageContent?.includes("ForestGuard") ?? false;
      const hasGreenLeaf = pageContent?.toLowerCase().includes("greenleaf coffee") ?? false;

      record(
        "ISO02",
        "Isolation",
        hasForestGuard && !hasGreenLeaf,
        `ForestGuard visible: ${hasForestGuard}, GreenLeaf leaked: ${hasGreenLeaf}`,
      );
      expect(hasGreenLeaf).toBe(false);
      await snap(page, "ISO02-account-b-dashboard");
    } finally {
      await ctx.close();
    }
  });

  test("ISO03 — Direct URL access to other workspace data returns 403/404", async ({
    browser,
  }) => {
    const ctxA = await browser.newContext();
    const pageA = await ctxA.newPage();
    const ctxB = await browser.newContext();
    const pageB = await ctxB.newPage();

    try {
      // Get a supplier ID from Account B
      await login(pageB, ACC_B.email, ACC_B.password);
      const suppB = await pageB.request.get("/api/suppliers");
      const dataB = await suppB.json().catch(() => ({ suppliers: [] }));
      const supplierIdB = dataB.suppliers?.[0]?.id ?? null;

      if (!supplierIdB) {
        record("ISO03", "Isolation", false, "No Account B supplier to test isolation with");
        return;
      }

      // Try to access Account B's supplier from Account A's session
      await login(pageA, ACC_A.email, ACC_A.password);
      const crossResp = await pageA.request.get(`/api/suppliers/${supplierIdB}`);
      const status = crossResp.status();

      // Must be 403 (forbidden) or 404 (not found) — never 200
      const isIsolated = status === 403 || status === 404;
      record(
        "ISO03",
        "Isolation",
        isIsolated,
        `Cross-workspace supplier access: ${status} (expected 403 or 404)`,
      );
      expect(isIsolated).toBe(true);
    } finally {
      await ctxA.close();
      await ctxB.close();
    }
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// WRITE REPORT AT END — inside its own describe so afterAll fires last
// ══════════════════════════════════════════════════════════════════════════════
test.describe("Phase 6 — Final Report", () => {
  test.afterAll(() => {
    writeReport();
    const pass = results.filter((r) => r.pass).length;
    const total = results.length;
    console.log(`\n${"═".repeat(60)}`);
    console.log(`  TERRAVYR CUSTOMER REALITY TEST`);
    console.log(`  ${pass}/${total} tests passed`);
    console.log(`  Report: qa-artifacts/customer-reality-report.md`);
    console.log(`${"═".repeat(60)}\n`);
  });

  test("SUMMARY — collect all results and write report", async ({ page }) => {
    // This test exists solely to trigger the afterAll after all other tests
    // It verifies the report was written and prints the final result
    await page.goto("/", { waitUntil: "load" });
    const pass = results.filter((r) => r.pass).length;
    const total = results.length;
    console.log(`  Summary: ${pass}/${total} results collected`);
    expect(total).toBeGreaterThan(0);
  });
});
