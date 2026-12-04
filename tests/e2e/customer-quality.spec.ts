/**
 * Customer Quality — Phase 3 (real-data in rendered UI) + basic accessibility smoke.
 *
 * Seeds real data, renders authenticated pages, and scans the VISIBLE text for
 * fake-data markers (lorem ipsum, placeholder/mock/demo), raw CUIDs/UUIDs, and
 * internal enum codes. Also captures basic a11y signals (lang, <h1>, img alt,
 * <title>). Public pages are scanned for lorem/placeholder too.
 */
import { test, expect, type APIRequestContext, type Page } from "@playwright/test";

const PUBLIC = ["/", "/about", "/pricing", "/enterprise", "/security", "/trust", "/docs", "/blog"];
const AUTH = ["/dashboard", "/suppliers", "/plots", "/evidence", "/intelligence", "/risk", "/reports", "/activity", "/billing", "/workflows", "/members", "/notifications"];

const LOREM = /lorem ipsum|dolor sit amet/i;
const PLACEHOLDER = /\b(mock data|demo data|sample data|placeholder|dummy data|TODO|FIXME)\b/i;
const CUID = /\bc[a-z0-9]{24}\b/;
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i;
const ENUM = /\b(UPLOADED|NEEDS_REVIEW|EVIDENCE_READY|REVIEW_NEEDED)\b/;

async function signup(request: APIRequestContext, email: string) {
  const res = await request.post("/api/auth/signup", {
    multipart: { name: "Quality Owner", email, password: "EvidencePass123!", company: `Quality Co ${Date.now()}`, commodity: "Coffee", region: "India, EU" },
    maxRedirects: 0,
  });
  expect([303, 409]).toContain(res.status());
}

async function audit(page: Page, route: string) {
  await page.goto(route, { waitUntil: "domcontentloaded", timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(1200);
  return page.evaluate(() => {
    const text = (document.body.innerText || "").replace(/\s+/g, " ");
    const imgsNoAlt = Array.from(document.querySelectorAll("img")).filter((i) => !i.getAttribute("alt") && i.getAttribute("aria-hidden") !== "true").length;
    return {
      text,
      lang: document.documentElement.getAttribute("lang") || "",
      title: document.title || "",
      h1Count: document.querySelectorAll("h1").length,
      imgsNoAlt,
    };
  });
}

test.describe("Customer Quality — real data + a11y smoke", () => {
  test.setTimeout(300_000);

  test("no fake data, lorem, raw IDs, or enum codes in customer-facing UI", async ({ browser }) => {
    const email = `quality.${Date.now()}-${Math.round(Math.random() * 1e6)}@example.com`;
    const ctx = await browser.newContext();
    await signup(ctx.request, email);

    // Seed real data so dashboard surfaces render meaningfully.
    const sup = await ctx.request.post("/api/suppliers", { data: { name: `Highland Estate ${Date.now()}`, country: "Colombia", commodity: "Coffee" } });
    const supplierId = (await sup.json()).supplier?.id as string | undefined;
    if (supplierId) {
      await ctx.request.post("/api/plots", { data: { supplierId, crop: "Coffee", latitude: 4.71, longitude: -74.07, hectares: 10 } });
      await ctx.request.post("/api/evidence", { data: { title: `Forest Certificate ${Date.now()}`, type: "Certification", supplierId } });
    }

    const page = await ctx.newPage();
    const dataFindings: string[] = [];
    const a11yFindings: string[] = [];

    for (const route of AUTH) {
      const r = await audit(page, route);
      if (LOREM.test(r.text)) dataFindings.push(`${route}: lorem ipsum`);
      if (PLACEHOLDER.test(r.text)) dataFindings.push(`${route}: placeholder (${r.text.match(PLACEHOLDER)?.[0]})`);
      if (CUID.test(r.text)) dataFindings.push(`${route}: CUID (${r.text.match(CUID)?.[0]})`);
      if (UUID.test(r.text)) dataFindings.push(`${route}: UUID (${r.text.match(UUID)?.[0]})`);
      if (ENUM.test(r.text)) dataFindings.push(`${route}: raw enum (${r.text.match(ENUM)?.[0]})`);
      if (!r.lang) a11yFindings.push(`${route}: missing <html lang>`);
      if (!r.title) a11yFindings.push(`${route}: missing <title>`);
      if (r.h1Count === 0) a11yFindings.push(`${route}: no <h1>`);
      if (r.imgsNoAlt > 0) a11yFindings.push(`${route}: ${r.imgsNoAlt} img(s) without alt`);
    }

    await ctx.close();
    console.log("[QUALITY auth] dataFindings:", JSON.stringify(dataFindings));
    console.log("[QUALITY auth] a11yFindings:", JSON.stringify(a11yFindings));

    // Hard requirement: no fake data / raw identifiers in customer-facing UI.
    expect(dataFindings, `Fake-data / raw-id findings:\n${dataFindings.join("\n")}`).toEqual([]);
    // Hard a11y baseline: every authenticated page declares a language.
    expect(a11yFindings.filter((f) => f.includes("missing <html lang>")), "all pages declare lang").toEqual([]);
  });

  test("public marketing pages contain no lorem/placeholder and declare lang+title", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const dataFindings: string[] = [];
    const a11yFindings: string[] = [];

    for (const route of PUBLIC) {
      const r = await audit(page, route);
      if (LOREM.test(r.text)) dataFindings.push(`${route}: lorem ipsum`);
      if (PLACEHOLDER.test(r.text)) dataFindings.push(`${route}: placeholder (${r.text.match(PLACEHOLDER)?.[0]})`);
      if (!r.lang) a11yFindings.push(`${route}: missing lang`);
      if (!r.title) a11yFindings.push(`${route}: missing title`);
      if (r.h1Count === 0) a11yFindings.push(`${route}: no h1`);
    }
    await ctx.close();
    console.log("[QUALITY public] dataFindings:", JSON.stringify(dataFindings));
    console.log("[QUALITY public] a11yFindings:", JSON.stringify(a11yFindings));

    expect(dataFindings, `Public fake-data findings:\n${dataFindings.join("\n")}`).toEqual([]);
    expect(a11yFindings.filter((f) => f.includes("missing lang") || f.includes("missing title")), "public pages declare lang+title").toEqual([]);
  });
});
