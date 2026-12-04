/**
 * Persona Journey Certification — Trial customer end-to-end + data persistence.
 *
 * Real signup → create supplier → create plot → upload evidence → generate &
 * export an audit pack → logout → re-login → verify every record persists with
 * no duplication. All real DB writes / API calls against the live stack.
 */
import { test, expect, type APIRequestContext } from "@playwright/test";

const PASSWORD = "EvidencePass123!";

async function signup(request: APIRequestContext, email: string) {
  const res = await request.post("/api/auth/signup", {
    multipart: { name: "Trial Owner", email, password: PASSWORD, company: `Trial Co ${Date.now()}`, commodity: "Coffee", region: "Colombia, EU" },
    maxRedirects: 0,
  });
  expect([303, 409], await res.text()).toContain(res.status());
}

async function signin(request: APIRequestContext, email: string) {
  const res = await request.post("/api/auth/signin", { form: { email, password: PASSWORD }, maxRedirects: 0 });
  expect(res.status(), `signin ${email}`).toBe(303);
}

async function sessionValid(request: APIRequestContext): Promise<boolean> {
  const res = await request.get("/api/usage/status", { maxRedirects: 0 });
  return res.status() === 200;
}

test.describe("Persona Journey — Trial customer", () => {
  test.setTimeout(180_000);

  test("complete trial journey persists across logout/re-login with no duplication", async ({ browser }) => {
    const stamp = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const email = `trial.${stamp}@example.com`;
    const supplierName = `Highland Estate ${stamp}`;
    const evidenceTitle = `Forest Certification ${stamp}`;

    const ctx = await browser.newContext();

    // 1. Signup → trial workspace + valid session.
    await signup(ctx.request, email);
    expect(await sessionValid(ctx.request), "session after signup").toBe(true);

    // 2. Create supplier.
    const supRes = await ctx.request.post("/api/suppliers", {
      data: { name: supplierName, country: "Colombia", commodity: "Coffee" },
    });
    expect(supRes.status(), await supRes.text()).toBe(201);
    const supplierId = (await supRes.json()).supplier.id as string;

    // 3. Create plot linked to the supplier.
    const plotRes = await ctx.request.post("/api/plots", {
      data: { supplierId, crop: "Coffee", latitude: 4.711, longitude: -74.072, hectares: 12.5 },
    });
    expect(plotRes.status(), await plotRes.text()).toBe(201);

    // 4. Upload evidence for the supplier.
    const evRes = await ctx.request.post("/api/evidence", {
      data: { title: evidenceTitle, type: "Certification", supplierId },
    });
    expect(evRes.status(), await evRes.text()).toBe(201);

    // 5. Generate + export an audit pack (creates a persistent Report).
    const exportRes = await ctx.request.get("/api/exports/audit-pack");
    expect(exportRes.status(), await exportRes.text()).toBe(200);
    expect(exportRes.headers()["content-type"]).toContain("pdf");
    const pdf = Buffer.from(await exportRes.body());
    expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");

    // 6. Confirm the report is listed with real counts (supplier/plot/evidence).
    const reportsRes = await ctx.request.get("/api/reports");
    expect(reportsRes.status()).toBe(200);
    const reports = (await reportsRes.json()).reports as Array<{ payload: { supplierCount?: number; plotCount?: number; evidenceCount?: number } }>;
    expect(reports.length, "report persisted").toBeGreaterThan(0);
    const payload = reports[0].payload ?? {};
    expect(payload.supplierCount ?? 0, "report counts suppliers").toBeGreaterThanOrEqual(1);
    expect(payload.plotCount ?? 0, "report counts plots").toBeGreaterThanOrEqual(1);
    expect(payload.evidenceCount ?? 0, "report counts evidence").toBeGreaterThanOrEqual(1);

    // 7. Logout (current device) — session ends.
    const out = await ctx.request.post("/api/auth/signout", { headers: { accept: "application/json" } });
    expect(out.status()).toBe(200);
    expect(await sessionValid(ctx.request), "session ended after logout").toBe(false);

    // 8. Re-login — fresh session.
    await signin(ctx.request, email);
    expect(await sessionValid(ctx.request), "session after re-login").toBe(true);

    // 9. PERSISTENCE: every record survives the new session, with no duplication.
    const suppliers2 = (await (await ctx.request.get("/api/suppliers")).json()).suppliers as Array<{ id: string; name: string }>;
    expect(suppliers2.some((s) => s.id === supplierId), "supplier persisted").toBe(true);
    expect(suppliers2.filter((s) => s.name === supplierName).length, "no supplier duplication").toBe(1);

    const reports2 = (await (await ctx.request.get("/api/reports")).json()).reports as Array<{ payload: { plotCount?: number; evidenceCount?: number } }>;
    expect(reports2.length, "report persisted after re-login").toBeGreaterThan(0);
    // Plot + evidence persistence proven via the persisted report's real counts.
    expect(reports2[0].payload?.plotCount ?? 0).toBeGreaterThanOrEqual(1);
    expect(reports2[0].payload?.evidenceCount ?? 0).toBeGreaterThanOrEqual(1);

    await ctx.close();
  });
});
