/**
 * Phase 1 — Database scale performance (real, measured).
 *
 * Bulk-seeds a substantial dataset into one workspace (500 suppliers, 1500 plots,
 * 3000 evidence docs) directly in the live DB, then measures real page-load and
 * API timings. getWorkspaceData loads suppliers/plots/evidence UNBOUNDED, so this
 * quantifies the scale cost of that design.
 */
import { test, expect, type APIRequestContext } from "@playwright/test";
import { config } from "dotenv";
import { Client } from "pg";

config({ path: ".env.local" });

async function signup(request: APIRequestContext, email: string) {
  const res = await request.post("/api/auth/signup", {
    multipart: { name: "Scale Owner", email, password: "EvidencePass123!", company: `Scale Co ${Date.now()}`, commodity: "Coffee", region: "India, EU" },
    maxRedirects: 0,
  });
  expect([303, 409]).toContain(res.status());
}

test.describe("Phase 1 — scale performance", () => {
  test.setTimeout(360_000);

  test("dashboard surfaces under a large dataset — measured load times", async ({ browser }) => {
    const email = `scale.${Date.now()}-${Math.round(Math.random() * 1e6)}@example.com`;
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

      // 500 suppliers
      await db.query(
        `INSERT INTO "Supplier" (id,"workspaceId",name,country,commodity,status,risk,"evidencePct","updatedAt","createdAt")
         SELECT gen_random_uuid()::text,$1,'Supplier '||g.i,'Colombia','Coffee',
           (ARRAY['INVITED','EVIDENCE_READY','REVIEW_NEEDED']::"SupplierStatus"[])[1+floor(random()*3)],
           (ARRAY['Low','Medium','High'])[1+floor(random()*3)], (random()*100)::int, NOW(), NOW()
         FROM generate_series(1,500) AS g(i)`,
        [workspaceId],
      );
      // 1500 plots distributed across suppliers
      await db.query(
        `WITH s AS (SELECT id,(row_number() OVER (ORDER BY id))-1 AS rn FROM "Supplier" WHERE "workspaceId"=$1),
              cnt AS (SELECT COUNT(*)::int c FROM s)
         INSERT INTO "Plot" (id,"workspaceId","supplierId",crop,latitude,longitude,hectares,"deforestationRisk","evidenceStatus","updatedAt","createdAt")
         SELECT gen_random_uuid()::text,$1,s.id,'Coffee',(random()*90),(random()*180-90),(random()*50)::double precision,
           (ARRAY['Low','Medium','High','Unassessed'])[1+floor(random()*4)],'Validated',NOW(),NOW()
         FROM generate_series(0,1499) AS g(i) CROSS JOIN cnt JOIN s ON s.rn = g.i % cnt.c`,
        [workspaceId],
      );
      // 3000 evidence documents distributed across suppliers
      await db.query(
        `WITH s AS (SELECT id,(row_number() OVER (ORDER BY id))-1 AS rn FROM "Supplier" WHERE "workspaceId"=$1),
              cnt AS (SELECT COUNT(*)::int c FROM s)
         INSERT INTO "EvidenceDocument" (id,"workspaceId","supplierId",title,type,status,confidence,"updatedAt","createdAt")
         SELECT gen_random_uuid()::text,$1,s.id,'Document '||g.i,'Certification',
           (ARRAY['UPLOADED','EXTRACTED','VALIDATED','NEEDS_REVIEW']::"EvidenceStatus"[])[1+floor(random()*4)],
           (random()*100)::int,NOW(),NOW()
         FROM generate_series(0,2999) AS g(i) CROSS JOIN cnt JOIN s ON s.rn = g.i % cnt.c`,
        [workspaceId],
      );
      const counts = await db.query(
        `SELECT (SELECT COUNT(*) FROM "Supplier" WHERE "workspaceId"=$1) sup,
                (SELECT COUNT(*) FROM "Plot" WHERE "workspaceId"=$1) plt,
                (SELECT COUNT(*) FROM "EvidenceDocument" WHERE "workspaceId"=$1) ev`,
        [workspaceId],
      );
      console.log(`[SCALE] seeded in ${Date.now() - seedStart}ms:`, JSON.stringify(counts.rows[0]));
    } finally {
      await db.end();
    }

    const page = await ctx.newPage();
    const timings: Record<string, number> = {};
    async function measure(label: string, route: string) {
      const t0 = Date.now();
      const resp = await page.goto(route, { waitUntil: "domcontentloaded", timeout: 60_000 }).catch(() => null);
      timings[label] = Date.now() - t0;
      expect(resp?.status() ?? 0, `${route} status`).toBeLessThan(400);
    }
    await measure("dashboard", "/dashboard");
    await measure("suppliers", "/suppliers");
    await measure("evidence", "/evidence");
    await measure("reports", "/reports");
    await measure("risk", "/risk");

    // API timing (getWorkspaceData-independent: suppliers list is its own query).
    const apiT0 = Date.now();
    const apiRes = await ctx.request.get("/api/suppliers");
    timings["api_suppliers"] = Date.now() - apiT0;
    expect(apiRes.status()).toBe(200);

    console.log("[SCALE-TIMINGS] " + JSON.stringify(timings));
    await ctx.close();

    // Report-only sanity bound: nothing should hang past 60s. (Not a perf SLA —
    // the measured numbers are the deliverable / evidence.)
    for (const [label, ms] of Object.entries(timings)) {
      expect(ms, `${label} completed`).toBeLessThan(60_000);
    }
  });
});
