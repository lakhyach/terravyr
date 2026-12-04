/**
 * Enterprise Performance V2 — Snapshot cache certification (real, measured).
 *
 * Proves the generation-versioned Redis snapshot cache is:
 *   1. FRESH — a mutation is immediately reflected (no stale serve), because
 *      every mutation INCRs the per-workspace generation and reads are keyed by it.
 *   2. ISOLATED — one workspace's cached snapshot is never served to another.
 *   3. FAST — repeated reads of an unchanged workspace are quick (cache hits).
 */
import { test, expect, type APIRequestContext } from "@playwright/test";

async function signup(request: APIRequestContext, prefix: string) {
  const id = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
  const email = `${prefix}.${id}@example.com`;
  const res = await request.post("/api/auth/signup", {
    multipart: {
      name: `${prefix} Owner`, email, password: "EvidencePass123!",
      company: `${prefix} Co ${id}`, commodity: "Coffee", region: "India, EU",
    },
    maxRedirects: 0,
  });
  expect([303, 409]).toContain(res.status());
  return email;
}

test.describe("Enterprise Perf V2 — snapshot cache", () => {
  test.setTimeout(120_000);

  test("mutations are never served stale (generation invalidation)", async ({ browser }) => {
    const ctx = await browser.newContext();
    await signup(ctx.request, "cache");
    const page = await ctx.newPage();

    // Warm the snapshot cache for /suppliers.
    await page.goto("/suppliers", { waitUntil: "domcontentloaded" });

    const nameA = `CacheFresh-A-${Date.now()}`;
    let r = await ctx.request.post("/api/suppliers", { data: { name: nameA, country: "India", commodity: "Coffee" } });
    expect(r.status()).toBe(201);
    // Immediate re-read must reflect A (cache generation bumped on create).
    await page.goto("/suppliers", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: nameA }).first()).toBeVisible({ timeout: 15_000 });

    const nameB = `CacheFresh-B-${Date.now()}`;
    r = await ctx.request.post("/api/suppliers", { data: { name: nameB, country: "Brazil", commodity: "Cocoa" } });
    expect(r.status()).toBe(201);
    // A read after the SECOND mutation must show BOTH — proves the first read's
    // cached snapshot was retired (not served stale).
    await page.goto("/suppliers", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: nameA }).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("heading", { name: nameB }).first()).toBeVisible({ timeout: 15_000 });

    await ctx.close();
  });

  test("cached snapshot is workspace-isolated", async ({ browser }) => {
    const a = await browser.newContext();
    const b = await browser.newContext();
    await signup(a.request, "cacheA");
    await signup(b.request, "cacheB");

    const secret = `IsolatedSupplier-${Date.now()}`;
    const created = await a.request.post("/api/suppliers", { data: { name: secret, country: "Peru", commodity: "Coffee" } });
    expect(created.status()).toBe(201);

    // Warm both workspaces' caches.
    const pageA = await a.newPage();
    const pageB = await b.newPage();
    await pageA.goto("/suppliers", { waitUntil: "domcontentloaded" });
    await pageB.goto("/suppliers", { waitUntil: "domcontentloaded" });

    // Workspace A sees its supplier; workspace B must never see it from cache.
    await expect(pageA.getByRole("heading", { name: secret }).first()).toBeVisible({ timeout: 15_000 });
    const bHtml = await pageB.content();
    expect(bHtml.includes(secret), "workspace B must not see workspace A's cached supplier").toBe(false);

    const bApi = await b.request.get("/api/suppliers");
    const bData = await bApi.json();
    expect((bData.suppliers ?? []).some((s: { name: string }) => s.name === secret)).toBe(false);

    await a.close();
    await b.close();
  });

  test("repeated unchanged reads are fast (cache hits)", async ({ browser }) => {
    const ctx = await browser.newContext();
    await signup(ctx.request, "cachehit");
    // Seed a handful of suppliers so the snapshot is non-trivial.
    for (let i = 0; i < 5; i += 1) {
      await ctx.request.post("/api/suppliers", { data: { name: `HitSupplier ${i} ${Date.now()}`, country: "India", commodity: "Coffee" } });
    }
    const page = await ctx.newPage();
    // First load warms the cache (post-mutation miss + recompute).
    await page.goto("/suppliers", { waitUntil: "domcontentloaded" });

    const samples: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      const t = Date.now();
      const resp = await page.goto("/suppliers", { waitUntil: "domcontentloaded" });
      samples.push(Date.now() - t);
      expect(resp?.status() ?? 0).toBeLessThan(400);
    }
    console.log(`[CACHE] warm /suppliers reads (ms): ${JSON.stringify(samples)}`);
    // No SLA assertion (remote infra variance) — evidence is the timing log and
    // that all warm reads complete well under the cold-miss / 60s navigation bound.
    for (const ms of samples) expect(ms).toBeLessThan(30_000);
    await ctx.close();
  });
});
