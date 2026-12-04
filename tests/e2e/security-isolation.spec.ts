/**
 * Phase 15 — Enterprise Security & Isolation Certification (real execution).
 *
 * Creates two independent workspaces (A and B) with separate browser contexts,
 * creates real resources in A, then attempts cross-workspace access from B and
 * from anonymous / invalid-token clients. Every attack must be denied.
 */
import { test, expect, type BrowserContext, type APIRequestContext } from "@playwright/test";

type Workspace = { ctx: BrowserContext; req: APIRequestContext; id: string; email: string };

async function signupWorkspace(browser: import("@playwright/test").Browser, prefix: string): Promise<Workspace> {
  const ctx = await browser.newContext();
  const id = `${Date.now()}-${Math.round(Math.random() * 1_000_000)}`;
  const email = `${prefix}.${id}@example.com`;
  const res = await ctx.request.post("/api/auth/signup", {
    multipart: {
      name: `${prefix} Operator`,
      email,
      password: "EvidencePass123!",
      company: `${prefix} Corridor ${id}`,
      commodity: "Coffee",
      region: "India, EU",
    },
    maxRedirects: 0,
  });
  expect([303, 409], `signup ${prefix}: ${await res.text()}`).toContain(res.status());
  return { ctx, req: ctx.request, id, email };
}

test.describe("Phase 15 — cross-workspace isolation", () => {
  test.setTimeout(180_000);

  test("Workspace B cannot read or mutate Workspace A resources", async ({ browser }) => {
    const a = await signupWorkspace(browser, "iso.a");
    const b = await signupWorkspace(browser, "iso.b");

    // A creates a real supplier
    const createA = await a.req.post("/api/suppliers", {
      data: { name: `Alpha Estate ${a.id}`, country: "India", commodity: "Coffee" },
    });
    expect(createA.status(), await createA.text()).toBe(201);
    const supplierAId = (await createA.json()).supplier.id as string;
    expect(supplierAId).toBeTruthy();

    // B creates its own supplier (control)
    const createB = await b.req.post("/api/suppliers", {
      data: { name: `Bravo Estate ${b.id}`, country: "Brazil", commodity: "Cocoa" },
    });
    expect(createB.status(), await createB.text()).toBe(201);

    // ── Attack 1: B reads A's supplier by id → must be 404 ──
    const read = await b.req.get(`/api/suppliers/${supplierAId}`);
    expect(read.status(), "cross-workspace supplier GET").toBe(404);

    // ── Attack 2: B mutates A's supplier by id → must be 404 ──
    const patch = await b.req.patch(`/api/suppliers/${supplierAId}`, {
      data: { name: "HACKED BY B" },
    });
    expect(patch.status(), "cross-workspace supplier PATCH").toBe(404);

    // ── Verify A's supplier name was not mutated ──
    const reReadA = await a.req.get(`/api/suppliers/${supplierAId}`);
    expect(reReadA.status()).toBe(200);
    expect((await reReadA.json()).supplier.name).toContain("Alpha Estate");

    // ── Attack 3: B's supplier list must not contain A's supplier ──
    const listB = await b.req.get("/api/suppliers");
    const bSuppliers = (await listB.json()).suppliers as Array<{ id: string }>;
    expect(bSuppliers.some((s) => s.id === supplierAId), "A supplier leaked into B list").toBe(false);

    // ── Attack 4: B exports A's report by id (ID guessing) → 404 ──
    const reportPdf = await b.req.get(`/api/exports/report-pdf/${supplierAId}`, { maxRedirects: 0 });
    expect([404]).toContain(reportPdf.status());

    await a.ctx.close();
    await b.ctx.close();
  });

  test("anonymous access to session APIs is denied (redirect to signin, no data)", async ({ browser }) => {
    const anon = await browser.newContext();
    const sessionGetEndpoints = [
      "/api/suppliers",
      "/api/reports",
      "/api/developers/tokens",
      "/api/developers/webhooks",
      "/api/usage/status",
      "/api/supply-chain/graph",
      "/api/workflows/instances",
      "/api/workflows/templates",
      "/api/dashboard/operational-pulse",
    ];
    const offenders: string[] = [];
    for (const path of sessionGetEndpoints) {
      const res = await anon.request.get(path, { maxRedirects: 0 });
      const status = res.status();
      const location = res.headers()["location"] ?? "";
      // Denial = 401, or a 3xx redirect to /signin. Anything serving data (200) or
      // a 500 (swallowed redirect) is a bug.
      const denied =
        status === 401 ||
        ([302, 303, 307, 308].includes(status) && location.includes("/signin"));
      if (!denied) offenders.push(`${path} -> ${status} (location: ${location || "none"})`);
    }
    await anon.close();
    expect(offenders, `Routes not redirecting anonymous users:\n${offenders.join("\n")}`).toEqual([]);
  });
});

test.describe("Phase 15 — API token misuse", () => {
  test.setTimeout(180_000);

  test("token API rejects missing and invalid bearer tokens", async ({ request }) => {
    const noBearer = await request.get("/api/v1/suppliers");
    expect(noBearer.status(), "missing bearer").toBe(401);

    const badBearer = await request.get("/api/v1/suppliers", {
      headers: { authorization: "Bearer tvyr_live_not_a_real_token_000000000000" },
    });
    expect(badBearer.status(), "invalid bearer").toBe(401);
  });

  test("a workspace token only sees its own workspace data", async ({ browser }) => {
    const a = await signupWorkspace(browser, "tok.a");
    const b = await signupWorkspace(browser, "tok.b");

    // A creates a supplier + a token
    const supRes = await a.req.post("/api/suppliers", {
      data: { name: `TokenScope Estate ${a.id}`, country: "India", commodity: "Coffee" },
    });
    expect(supRes.status()).toBe(201);
    const aSupplierId = (await supRes.json()).supplier.id as string;

    const tokRes = await a.req.post("/api/developers/tokens", { data: { name: "Isolation token" } });
    expect(tokRes.status(), await tokRes.text()).toBe(200);
    const aSecret = (await tokRes.json()).secret as string;
    expect(aSecret).toMatch(/^tvyr_live_/);

    // B creates its own token
    const tokB = await b.req.post("/api/developers/tokens", { data: { name: "B token" } });
    expect(tokB.status()).toBe(200);
    const bSecret = (await tokB.json()).secret as string;

    // A's token sees A's supplier
    const aView = await a.req.get("/api/v1/suppliers", {
      headers: { authorization: `Bearer ${aSecret}` },
    });
    expect(aView.status()).toBe(200);
    const aList = (await aView.json()).suppliers as Array<{ id: string }>;
    expect(aList.some((s) => s.id === aSupplierId), "A token should see A supplier").toBe(true);

    // B's token must NOT see A's supplier
    const bView = await b.req.get("/api/v1/suppliers", {
      headers: { authorization: `Bearer ${bSecret}` },
    });
    expect(bView.status()).toBe(200);
    const bList = (await bView.json()).suppliers as Array<{ id: string }>;
    expect(bList.some((s) => s.id === aSupplierId), "A supplier leaked to B token").toBe(false);

    await a.ctx.close();
    await b.ctx.close();
  });
});

test.describe("Phase 15 — SCIM auth", () => {
  test("SCIM endpoints reject missing/invalid tokens", async ({ request }) => {
    const noToken = await request.get("/api/scim/v2/Users", { maxRedirects: 0 });
    expect([401]).toContain(noToken.status());

    const badToken = await request.get("/api/scim/v2/Users", {
      headers: { authorization: "Bearer scim_invalid_token" },
      maxRedirects: 0,
    });
    expect([401]).toContain(badToken.status());
  });
});
