/**
 * Phase 2 — API Token Lifecycle Certification (real tokens, live API).
 *
 * Proves the new revocation mechanism end-to-end: create → use → revoke (with
 * reason + audit trail) → rejected → rotate → cross-workspace isolation.
 */
import { test, expect, type APIRequestContext } from "@playwright/test";

async function signup(request: APIRequestContext, prefix: string) {
  const id = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
  const res = await request.post("/api/auth/signup", {
    multipart: {
      name: `${prefix} Owner`,
      email: `${prefix}.${id}@example.com`,
      password: "EvidencePass123!",
      company: `${prefix} Co ${id}`,
      commodity: "Coffee",
      region: "India, EU",
    },
    maxRedirects: 0,
  });
  expect([303, 409], await res.text()).toContain(res.status());
}

test.describe("Phase 2 — API token lifecycle", () => {
  test.setTimeout(180_000);

  test("create, use, revoke, reject, rotate, and isolate API tokens", async ({ browser }) => {
    const ctx = await browser.newContext();
    await signup(ctx.request, "tok.life");

    // 1. Create a token.
    const createRes = await ctx.request.post("/api/developers/tokens", { data: { name: "Primary integration" } });
    expect(createRes.status(), await createRes.text()).toBe(200);
    const created = await createRes.json();
    const secret1 = created.secret as string;
    const id1 = created.token.id as string;
    expect(secret1).toMatch(/^tvyr_live_/);

    // 2. Valid token works against the v1 API.
    const useValid = await ctx.request.get("/api/v1/suppliers", { headers: { authorization: `Bearer ${secret1}` } });
    expect(useValid.status(), "valid token").toBe(200);

    // 3. Revoke the token with a reason.
    const revoke = await ctx.request.delete(`/api/developers/tokens/${id1}`, { data: { reason: "Suspected compromise" } });
    expect(revoke.status(), await revoke.text()).toBe(200);
    expect((await revoke.json()).revoked).toBe(true);

    // 4. Revoked token is immediately rejected with 401.
    const useRevoked = await ctx.request.get("/api/v1/suppliers", { headers: { authorization: `Bearer ${secret1}` } });
    expect(useRevoked.status(), "revoked token rejected").toBe(401);
    expect((await useRevoked.text()).toLowerCase()).toContain("revoked");

    // 5. Token list reflects revoked status.
    const list = await ctx.request.get("/api/developers/tokens");
    expect(list.status()).toBe(200);
    const tokens = (await list.json()).tokens as Array<{ id: string; status: string }>;
    const revokedRow = tokens.find((t) => t.id === id1);
    expect(revokedRow?.status, "list shows revoked").toBe("revoked");

    // 6. Rotation: a revoked token frees the quota, so a new token can be created.
    const rotateRes = await ctx.request.post("/api/developers/tokens", { data: { name: "Rotated integration" } });
    expect(rotateRes.status(), `rotation: ${await rotateRes.text()}`).toBe(200);
    const secret2 = (await rotateRes.json()).secret as string;
    const useRotated = await ctx.request.get("/api/v1/suppliers", { headers: { authorization: `Bearer ${secret2}` } });
    expect(useRotated.status(), "rotated token works").toBe(200);

    // 7. Cross-workspace isolation: workspace B cannot revoke workspace A's token.
    const bCtx = await browser.newContext();
    await signup(bCtx.request, "tok.other");
    const bRevoke = await bCtx.request.delete(`/api/developers/tokens/${id1}`, { data: { reason: "attack" } });
    expect(bRevoke.status(), "cross-workspace revoke denied").toBe(404);

    // 8. Audit trail records the revocation (human-readable).
    const audit = await ctx.request.get("/api/exports/audit");
    expect(audit.status()).toBe(200);
    const auditCsv = await audit.text();
    expect(auditCsv, "audit trail contains revocation event").toContain("API Key Revoked");

    await ctx.close();
    await bCtx.close();
  });

  test("missing and invalid bearer tokens are rejected", async ({ request }) => {
    const none = await request.get("/api/v1/suppliers");
    expect(none.status()).toBe(401);
    const bad = await request.get("/api/v1/suppliers", { headers: { authorization: "Bearer tvyr_live_invalid000000000000" } });
    expect(bad.status()).toBe(401);
  });
});
