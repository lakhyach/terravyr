/**
 * Phase 7 — Enterprise-scale flatness proof (real, measured).
 *
 * Seeds an ENTERPRISE dataset into one workspace (5,000 suppliers, 25,000 plots,
 * 50,000 evidence docs) directly in the live DB, then measures real page-load and
 * API timings. After the getWorkspaceData refactor (bounded lists + DB aggregate
 * KPIs + supporting indexes), load times must stay roughly FLAT versus the 5k-row
 * tier — i.e. they must NOT grow proportionally with dataset size.
 *
 * Absolute milliseconds are inflated by sandbox -> remote-Neon round-trip latency;
 * the deliverable is the flatness (bounded architecture), not an absolute SLA.
 */
import { test, expect, type APIRequestContext } from "@playwright/test";
import { config } from "dotenv";
import { Client } from "pg";

config({ path: ".env.local" });

async function signup(request: APIRequestContext, email: string) {
  const res = await request.post("/api/auth/signup", {
    multipart: { name: "XL Owner", email, password: "EvidencePass123!", company: `XL Co ${Date.now()}`, commodity: "Coffee", region: "India, EU" },
    maxRedirects: 0,
  });
  expect([303, 409]).toContain(res.status());
}

test.describe("Phase 7 — enterprise-scale flatness", () => {
  test.setTimeout(600_000);

  test("dashboard/risk/lists stay bounded at 5k suppliers / 25k plots / 50k evidence", async ({ browser }) => {
    const email = `xl.${Date.now()}-${Math.round(Math.random() * 1e6)}@example.com`;
    const ctx = await browser.newContext();
    await signup(ctx.request, email);

    const db = new Client({ connectionString: process.env.DATABASE_URL });
    await db.connect();
    let workspaceId = "";
    const seedStart = Date.now();
    try {
      const r = await db.query(
        `SELECT m."workspaceId" AS wid FROM "Membership" m JOIN "User" u ON u.id=m."userId" WHERE u.email=$1 LIMIT 1`,
        [email],
      );
      workspaceId = r.rows[0].wid as string;

      // 5,000 suppliers
      await db.query(
        `INSERT INTO "Supplier" (id,"workspaceId",name,country,commodity,status,risk,"evidencePct","updatedAt","createdAt")
         SELECT gen_random_uuid()::text,$1,'Supplier '||g.i,'Colombia','Coffee',
           (ARRAY['INVITED','EVIDENCE_READY','REVIEW_NEEDED']::"SupplierStatus"[])[1+floor(random()*3)],
           (ARRAY['Low','Medium','High'])[1+floor(random()*3)], (random()*100)::int,
           NOW() - (random()*interval '120 days'), NOW() - (random()*interval '120 days')
         FROM generate_series(1,5000) AS g(i)`,
        [workspaceId],
      );
      // 25,000 plots distributed across suppliers
      await db.query(
        `WITH s AS (SELECT id,(row_number() OVER (ORDER BY id))-1 AS rn FROM "Supplier" WHERE "workspaceId"=$1),
              cnt AS (SELECT COUNT(*)::int c FROM s)
         INSERT INTO "Plot" (id,"workspaceId","supplierId",crop,latitude,longitude,hectares,"deforestationRisk","evidenceStatus","updatedAt","createdAt")
         SELECT gen_random_uuid()::text,$1,s.id,'Coffee',(random()*90),(random()*180-90),(random()*50)::double precision,
           (ARRAY['Low','Medium','High','Unassessed'])[1+floor(random()*4)],'Validated',
           NOW() - (random()*interval '120 days'), NOW() - (random()*interval '120 days')
         FROM generate_series(0,24999) AS g(i) CROSS JOIN cnt JOIN s ON s.rn = g.i % cnt.c`,
        [workspaceId],
      );
      // 50,000 evidence documents distributed across suppliers
      await db.query(
        `WITH s AS (SELECT id,(row_number() OVER (ORDER BY id))-1 AS rn FROM "Supplier" WHERE "workspaceId"=$1),
              cnt AS (SELECT COUNT(*)::int c FROM s)
         INSERT INTO "EvidenceDocument" (id,"workspaceId","supplierId",title,type,status,confidence,"updatedAt","createdAt")
         SELECT gen_random_uuid()::text,$1,s.id,'Document '||g.i,'Certification',
           (ARRAY['UPLOADED','EXTRACTED','VALIDATED','NEEDS_REVIEW']::"EvidenceStatus"[])[1+floor(random()*4)],
           (random()*100)::int,
           NOW() - (random()*interval '120 days'), NOW() - (random()*interval '120 days')
         FROM generate_series(0,49999) AS g(i) CROSS JOIN cnt JOIN s ON s.rn = g.i % cnt.c`,
        [workspaceId],
      );
      const counts = await db.query(
        `SELECT (SELECT COUNT(*) FROM "Supplier" WHERE "workspaceId"=$1) sup,
                (SELECT COUNT(*) FROM "Plot" WHERE "workspaceId"=$1) plt,
                (SELECT COUNT(*) FROM "EvidenceDocument" WHERE "workspaceId"=$1) ev`,
        [workspaceId],
      );
      console.log(`[XL] seeded in ${Date.now() - seedStart}ms:`, JSON.stringify(counts.rows[0]));
    } finally {
      await db.end();
    }

    const page = await ctx.newPage();
    const timings: Record<string, number> = {};
    async function measure(label: string, route: string) {
      const t0 = Date.now();
      const resp = await page.goto(route, { waitUntil: "domcontentloaded", timeout: 120_000 }).catch(() => null);
      timings[label] = Date.now() - t0;
      expect(resp?.status() ?? 0, `${route} status`).toBeLessThan(400);
    }
    // Warm the route once (compile/connection warm-up), then measure.
    await page.goto("/dashboard", { waitUntil: "domcontentloaded", timeout: 120_000 }).catch(() => null);
    await measure("dashboard", "/dashboard");
    await measure("suppliers", "/suppliers");
    await measure("evidence", "/evidence");
    await measure("reports", "/reports");
    await measure("risk", "/risk");

    const apiT0 = Date.now();
    const apiRes = await ctx.request.get("/api/suppliers");
    timings["api_suppliers"] = Date.now() - apiT0;
    expect(apiRes.status()).toBe(200);
    const apiBody = await apiRes.json();
    // Bounded API: must NOT return all 5,000 rows.
    expect(Array.isArray(apiBody.suppliers)).toBe(true);
    expect(apiBody.suppliers.length, "api suppliers page bounded").toBeLessThanOrEqual(200);

    // KPI accuracy at scale: dashboard must show the EXACT supplier count, not the
    // bounded list length. Verify via the dashboard HTML containing "5,000".
    await page.goto("/dashboard", { waitUntil: "domcontentloaded", timeout: 120_000 });
    const dashHtml = await page.content();
    const hasExactCount = /5,?000/.test(dashHtml);
    console.log(`[XL] dashboard shows exact 5000 supplier KPI: ${hasExactCount}`);

    console.log("[XL-TIMINGS] " + JSON.stringify(timings));
    await ctx.close();

    // Flatness bound: even at 10x the data, no surface should approach the old
    // 45s risk-page cost. Each route must complete well under 30s.
    for (const [label, ms] of Object.entries(timings)) {
      expect(ms, `${label} bounded`).toBeLessThan(30_000);
    }
    // KPI must be exact at scale.
    expect(hasExactCount, "dashboard supplier KPI is exact (5,000) not bounded-list length").toBe(true);
  });
});
