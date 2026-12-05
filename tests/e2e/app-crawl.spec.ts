/**
 * Customer Reality — Phase 1: full application crawl (real browser).
 *
 * Visits every public and authenticated route, capturing: HTTP status (404/5xx),
 * hydration warnings, uncaught page errors, and console errors. Public routes are
 * crawled anonymously; authenticated routes use a real signed-up session.
 */
import { test, expect, type APIRequestContext, type Page } from "@playwright/test";

const PUBLIC_ROUTES = [
  "/", "/about", "/pricing", "/enterprise", "/blog", "/docs", "/docs/api",
  "/docs/eudr-registration", "/contact", "/security", "/careers", "/demo",
  "/customers", "/case-studies", "/changelog", "/integrations", "/solutions",
  "/resources", "/roadmap", "/journal", "/help", "/support", "/trust",
  "/privacy", "/terms", "/dpa",
];

const AUTH_ROUTES = process.env.E2E_CRAWL_ROUTES?.split(",").filter(Boolean) ?? [
  "/dashboard", "/suppliers", "/plots", "/plots/map", "/evidence", "/intelligence",
  "/reports", "/activity", "/developers", "/billing", "/admin", "/risk",
  "/workflows", "/workflows/inbox", "/workspace", "/members", "/notifications",
  "/account", "/account/security", "/profile", "/settings", "/dds", "/dds/review",
  "/search",
];

const HYDRATION = [
  /hydrat/i, /did not match/i, /server rendered html/i,
  /text content does not match/i, /server\/client/i, /Expected server HTML/i,
];

// Console noise that is not an app defect (GPU/canvas, devtools, favicon).
const IGNORE = [
  /WebGL/i, /GL Driver/i, /GROUP_MARKER/i, /ReadPixels/i,
  /favicon/i, /React DevTools/i, /ResizeObserver loop/i,
  /Download the React/i, /\[Fast Refresh\]/i,
];

function classify(text: string) {
  const isHydration = HYDRATION.some((re) => re.test(text));
  const isIgnorable = IGNORE.some((re) => re.test(text));
  return { isHydration, isIgnorable };
}

async function signup(request: APIRequestContext, email: string) {
  const res = await request.post("/api/auth/signup", {
    multipart: { name: "Crawl Owner", email, password: "EvidencePass123!", company: `Crawl Co ${Date.now()}`, commodity: "Coffee", region: "India, EU" },
    maxRedirects: 0,
  });
  expect([303, 409]).toContain(res.status());
}

type RouteFinding = { route: string; status: number; hydration: string[]; pageErrors: string[]; consoleErrors: string[]; redirectedToSignin: boolean };

async function crawl(page: Page, route: string, expectAuth: boolean): Promise<RouteFinding> {
  const hydration: string[] = [];
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];

  const onConsole = (msg: import("@playwright/test").ConsoleMessage) => {
    if (msg.type() !== "error" && msg.type() !== "warning") return;
    const text = msg.text();
    const { isHydration, isIgnorable } = classify(text);
    if (isHydration) hydration.push(text);
    else if (msg.type() === "error" && !isIgnorable) consoleErrors.push(text);
  };
  const onPageError = (err: Error) => pageErrors.push(err.message);
  page.on("console", onConsole);
  page.on("pageerror", onPageError);

  let status = 0;
  try {
    const resp = await page.goto(route, { waitUntil: "domcontentloaded", timeout: 30_000 });
    status = resp?.status() ?? 0;
  } catch {
    status = -1;
  }
  await page.waitForTimeout(1500); // let client effects / hydration settle
  const redirectedToSignin = expectAuth && /\/signin/.test(page.url());

  page.off("console", onConsole);
  page.off("pageerror", onPageError);
  return { route, status, hydration, pageErrors, consoleErrors, redirectedToSignin };
}

test.describe("Customer Reality — full application crawl", () => {
  test.setTimeout(300_000);

  test("public routes load without errors", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const findings: RouteFinding[] = [];
    for (const route of PUBLIC_ROUTES) findings.push(await crawl(page, route, false));
    await ctx.close();

    const httpErrors = findings.filter((f) => f.status >= 400 || f.status === -1).map((f) => `${f.route} → ${f.status}`);
    const hydrationIssues = findings.filter((f) => f.hydration.length).map((f) => `${f.route}: ${f.hydration[0]}`);
    const pageErrs = findings.filter((f) => f.pageErrors.length).map((f) => `${f.route}: ${f.pageErrors[0]}`);
    const consoleErrs = findings.filter((f) => f.consoleErrors.length).map((f) => `${f.route}: ${f.consoleErrors[0]}`);

    console.log("[CRAWL public] http errors:", JSON.stringify(httpErrors));
    console.log("[CRAWL public] hydration:", JSON.stringify(hydrationIssues));
    console.log("[CRAWL public] pageErrors:", JSON.stringify(pageErrs));
    console.log("[CRAWL public] consoleErrors:", JSON.stringify(consoleErrs));

    expect(httpErrors, `HTTP errors:\n${httpErrors.join("\n")}`).toEqual([]);
    expect(hydrationIssues, `Hydration:\n${hydrationIssues.join("\n")}`).toEqual([]);
    expect(pageErrs, `Page errors:\n${pageErrs.join("\n")}`).toEqual([]);
  });

  test("authenticated routes load without errors", async ({ browser }) => {
    const email = `crawl.${Date.now()}-${Math.round(Math.random() * 1e6)}@example.com`;
    const ctx = await browser.newContext();
    await signup(ctx.request, email);
    const page = await ctx.newPage();
    const findings: RouteFinding[] = [];
    for (const route of AUTH_ROUTES) findings.push(await crawl(page, route, true));
    await ctx.close();

    const httpErrors = findings.filter((f) => f.status >= 400 || f.status === -1).map((f) => `${f.route} → ${f.status}`);
    const signinRedirects = findings.filter((f) => f.redirectedToSignin).map((f) => f.route);
    const hydrationIssues = findings.filter((f) => f.hydration.length).map((f) => `${f.route}: ${f.hydration[0]}`);
    const pageErrs = findings.filter((f) => f.pageErrors.length).map((f) => `${f.route}: ${f.pageErrors[0]}`);
    const consoleErrs = findings.filter((f) => f.consoleErrors.length).map((f) => `${f.route}: ${f.consoleErrors[0]}`);

    console.log("[CRAWL auth] http errors:", JSON.stringify(httpErrors));
    console.log("[CRAWL auth] signin redirects:", JSON.stringify(signinRedirects));
    console.log("[CRAWL auth] hydration:", JSON.stringify(hydrationIssues));
    console.log("[CRAWL auth] pageErrors:", JSON.stringify(pageErrs));
    console.log("[CRAWL auth] consoleErrors:", JSON.stringify(consoleErrs));

    expect(httpErrors, `HTTP errors:\n${httpErrors.join("\n")}`).toEqual([]);
    expect(signinRedirects, `Auth routes bounced to signin:\n${signinRedirects.join("\n")}`).toEqual([]);
    expect(hydrationIssues, `Hydration:\n${hydrationIssues.join("\n")}`).toEqual([]);
    expect(pageErrs, `Page errors:\n${pageErrs.join("\n")}`).toEqual([]);
  });
});
