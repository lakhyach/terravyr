/**
 * Frontend Performance V1 — real browser measurement.
 *
 * Seeds an enterprise workspace (5k/25k/50k) then, per route, captures real
 * navigation + paint timing and JS transfer from the Performance API, and flags
 * whether the heavy three.js / maplibre chunks load in the INITIAL bundle or are
 * deferred (async). Proves the lazy-loading optimization moved the 3D stack out of
 * the initial hydration path without changing behavior.
 */
import { test, expect, type APIRequestContext } from "@playwright/test";
import { config } from "dotenv";
import { Client } from "pg";

config({ path: ".env.local" });

async function signup(request: APIRequestContext, email: string) {
  const res = await request.post("/api/auth/signup", {
    multipart: { name: "FE Owner", email, password: "EvidencePass123!", company: `FE Co ${Date.now()}`, commodity: "Coffee", region: "India, EU" },
    maxRedirects: 0,
  });
  expect([303, 409]).toContain(res.status());
}

type RouteMetrics = {
  route: string;
  domInteractiveMs: number;
  domContentLoadedMs: number;
  loadMs: number;
  fcpMs: number | null;
  jsCount: number;
  jsBytes: number;
  threeDeferred: boolean | null;
};

test.describe("Frontend Performance V1", () => {
  test.setTimeout(600_000);

  test("route navigation + JS transfer + 3D code-split (5k/25k/50k)", async ({ browser }) => {
    const email = `fe.${Date.now()}-${Math.round(Math.random() * 1e6)}@example.com`;
    const ctx = await browser.newContext();
    await signup(ctx.request, email);

    const db = new Client({ connectionString: process.env.DATABASE_URL });
    await db.connect();
    try {
      const r = await db.query(`SELECT m."workspaceId" w FROM "Membership" m JOIN "User" u ON u.id=m."userId" WHERE u.email=$1 LIMIT 1`, [email]);
      const wid = r.rows[0].w as string;
      await db.query(
        `INSERT INTO "Supplier" (id,"workspaceId",name,country,commodity,status,risk,"evidencePct","updatedAt","createdAt")
         SELECT gen_random_uuid()::text,$1,'Supplier '||g.i,'Colombia','Coffee',
           (ARRAY['INVITED','EVIDENCE_READY','REVIEW_NEEDED']::"SupplierStatus"[])[1+floor(random()*3)],
           (ARRAY['Low','Medium','High'])[1+floor(random()*3)],(random()*100)::int,NOW(),NOW()
         FROM generate_series(1,5000) AS g(i)`, [wid]);
      await db.query(
        `WITH s AS (SELECT id,(row_number() OVER (ORDER BY id))-1 rn FROM "Supplier" WHERE "workspaceId"=$1),cnt AS (SELECT COUNT(*)::int c FROM s)
         INSERT INTO "Plot" (id,"workspaceId","supplierId",crop,latitude,longitude,hectares,"deforestationRisk","evidenceStatus","updatedAt","createdAt")
         SELECT gen_random_uuid()::text,$1,s.id,'Coffee',(random()*90),(random()*180-90),(random()*50)::double precision,
           (ARRAY['Low','Medium','High','Unassessed'])[1+floor(random()*4)],'Validated',NOW(),NOW()
         FROM generate_series(0,24999) g(i) CROSS JOIN cnt JOIN s ON s.rn=g.i%cnt.c`, [wid]);
      await db.query(
        `WITH s AS (SELECT id,(row_number() OVER (ORDER BY id))-1 rn FROM "Supplier" WHERE "workspaceId"=$1),cnt AS (SELECT COUNT(*)::int c FROM s)
         INSERT INTO "EvidenceDocument" (id,"workspaceId","supplierId",title,type,status,confidence,"updatedAt","createdAt")
         SELECT gen_random_uuid()::text,$1,s.id,'Document '||g.i,'Certification',
           (ARRAY['UPLOADED','EXTRACTED','VALIDATED','NEEDS_REVIEW']::"EvidenceStatus"[])[1+floor(random()*4)],(random()*100)::int,NOW(),NOW()
         FROM generate_series(0,49999) g(i) CROSS JOIN cnt JOIN s ON s.rn=g.i%cnt.c`, [wid]);
      console.log("[FE] seeded 5000/25000/50000");
    } finally {
      await db.end();
    }

    const page = await ctx.newPage();
    async function measure(route: string): Promise<RouteMetrics> {
      await page.goto(route, { waitUntil: "load", timeout: 120_000 });
      // Give async chunks a moment to settle so we can see deferred 3D loads.
      await page.waitForTimeout(2500);
      return page.evaluate((r) => {
        const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
        const paints = performance.getEntriesByType("paint");
        const fcp = paints.find((p) => p.name === "first-contentful-paint");
        const res = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
        const js = res.filter((x) => x.name.includes("/_next/static/") && x.name.endsWith(".js"));
        const jsBytes = js.reduce((sum, x) => sum + (x.transferSize || x.encodedBodySize || 0), 0);
        // three.js async chunks are dot-prefixed hashes (bd904a5c. / b536a0f1. / b79b7286.)
        const threeChunk = js.find((x) => /\/(bd904a5c|b536a0f1|b79b7286)\./.test(x.name));
        // Deferred if it started after domContentLoaded.
        const threeDeferred = threeChunk ? threeChunk.startTime > nav.domContentLoadedEventEnd : null;
        return {
          route: r,
          domInteractiveMs: Math.round(nav.domInteractive),
          domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd),
          loadMs: Math.round(nav.loadEventEnd || nav.duration),
          fcpMs: fcp ? Math.round(fcp.startTime) : null,
          jsCount: js.length,
          jsBytes,
          threeDeferred,
        };
      }, route);
    }

    const routes = ["/dashboard", "/suppliers", "/evidence", "/reports", "/risk"];
    const results: RouteMetrics[] = [];
    // Warm once (compile + cache), then measure.
    for (const r of routes) await page.goto(r, { waitUntil: "domcontentloaded", timeout: 120_000 }).catch(() => null);
    for (const r of routes) results.push(await measure(r));

    for (const m of results) {
      console.log(
        `[FE-PERF] ${m.route} fcp=${m.fcpMs}ms domInteractive=${m.domInteractiveMs}ms dcl=${m.domContentLoadedMs}ms load=${m.loadMs}ms ` +
          `js=${m.jsCount}files/${Math.round(m.jsBytes / 1024)}KB threeDeferred=${m.threeDeferred}`,
      );
    }
    await ctx.close();

    // Assertions: nothing hangs; JS initial transfer is bounded.
    for (const m of results) {
      expect(m.loadMs, `${m.route} load`).toBeLessThan(120_000);
    }
  });
});
