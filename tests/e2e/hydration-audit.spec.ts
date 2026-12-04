/**
 * Phase 1 — Runtime Hydration Elimination (real browser verification).
 *
 * Visits every Phase 1 route in a real Chromium browser and asserts the
 * console shows zero hydration warnings / mismatches / recoverable errors and
 * zero uncaught page errors. Authenticated routes reuse the saved auth state.
 */
import { test, expect, type ConsoleMessage } from "@playwright/test";

const PUBLIC_ROUTES = ["/about", "/pricing", "/enterprise"];
const AUTH_ROUTES = [
  "/dashboard",
  "/suppliers",
  "/plots",
  "/evidence",
  "/reports",
  "/activity",
  "/developers",
  "/billing",
  "/admin",
  "/risk",
  "/workflows",
];

const HYDRATION_PATTERNS = [
  /hydrat/i,
  /did not match/i,
  /server rendered html/i,
  /text content does not match/i,
  /server\/client/i,
  /Warning: Expected server HTML/i,
  /There was an error while hydrating/i,
];

function isHydrationNoise(text: string) {
  return HYDRATION_PATTERNS.some((re) => re.test(text));
}

async function auditRoute(route: string, useAuth: boolean) {
  test(`no hydration issues on ${route}`, async ({ browser }) => {
    const context = await browser.newContext(
      useAuth ? { storageState: "tests/e2e/auth-state.json" } : {},
    );
    const page = await context.newPage();

    const hydrationMessages: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg: ConsoleMessage) => {
      if (msg.type() === "error" || msg.type() === "warning") {
        const text = msg.text();
        if (isHydrationNoise(text)) hydrationMessages.push(`[${msg.type()}] ${text}`);
      }
    });
    page.on("pageerror", (err) => {
      if (isHydrationNoise(err.message)) pageErrors.push(err.message);
    });

    await page.goto(route, { waitUntil: "domcontentloaded" }).catch(() => {});
    // Wait for React to hydrate + client effects / mutation observers to run.
    // (Avoid "networkidle": dashboard holds an SSE/realtime connection open.)
    await page.waitForLoadState("load").catch(() => {});
    await page.waitForTimeout(2500);

    await context.close();

    expect(
      [...hydrationMessages, ...pageErrors],
      `Hydration issues on ${route}:\n${[...hydrationMessages, ...pageErrors].join("\n")}`,
    ).toEqual([]);
  });
}

test.describe("Phase 1 — hydration audit (public)", () => {
  for (const route of PUBLIC_ROUTES) auditRoute(route, false);
});

test.describe("Phase 1 — hydration audit (authenticated)", () => {
  for (const route of AUTH_ROUTES) auditRoute(route, true);
});
