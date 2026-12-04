/**
 * Phase 7 — Device Management & Selective Session Revocation (real execution).
 *
 * Opens 5 concurrent real sessions of one user, lists them via the security API,
 * selectively revokes one device, and proves: that device dies immediately, the
 * other four survive (no collateral), another user cannot revoke them
 * (isolation), logout-all kills the rest, and the audit trail records it.
 */
import { test, expect, type APIRequestContext, type BrowserContext } from "@playwright/test";

const PASSWORD = "EvidencePass123!";

async function signup(ctx: BrowserContext, email: string) {
  const res = await ctx.request.post("/api/auth/signup", {
    multipart: { name: "Device Owner", email, password: PASSWORD, company: `Device Co ${Date.now()}`, commodity: "Coffee", region: "India, EU" },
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

async function currentSid(request: APIRequestContext): Promise<string> {
  const res = await request.get("/api/security/sessions");
  expect(res.status(), "list sessions").toBe(200);
  const body = await res.json();
  return body.currentSessionId as string;
}

test.describe("Phase 7 — Device management", () => {
  test.setTimeout(240_000);

  test("5 concurrent sessions: selective revoke kills one, spares the rest", async ({ browser }) => {
    const email = `device.${Date.now()}-${Math.round(Math.random() * 1e6)}@example.com`;

    // 5 concurrent sessions of the same user.
    const c1 = await browser.newContext();
    await signup(c1, email);
    const others: BrowserContext[] = [];
    for (let i = 0; i < 4; i++) {
      const c = await browser.newContext();
      await signin(c.request, email);
      others.push(c);
    }
    const contexts = [c1, ...others];

    // Each context's own session id.
    const sids = await Promise.all(contexts.map((c) => currentSid(c.request)));
    expect(new Set(sids).size, "5 distinct sessions").toBe(5);

    // The security API lists all active devices with real metadata.
    const listRes = await c1.request.get("/api/security/sessions");
    const list = await listRes.json();
    expect(list.sessions.length, "lists >=5 active sessions").toBeGreaterThanOrEqual(5);
    const sample = list.sessions[0];
    expect(sample).toHaveProperty("browser");
    expect(sample).toHaveProperty("os");
    expect(sample).toHaveProperty("deviceType");
    expect(list.sessions.some((s: { current: boolean }) => s.current), "current device flagged").toBe(true);

    // Revoke session #3 (index 2) from c1 (same user owns all sessions).
    const victimSid = sids[2];
    const revoke = await c1.request.delete(`/api/security/sessions/${victimSid}`, { data: { reason: "Stolen laptop" } });
    expect(revoke.status(), await revoke.text()).toBe(200);
    expect((await revoke.json()).revoked).toBe(true);

    // Immediate effect: the revoked device dies, the other four survive.
    expect(await sessionValid(contexts[2].request), "revoked device denied").toBe(false);
    for (const i of [0, 1, 3, 4]) {
      expect(await sessionValid(contexts[i].request), `device ${i} survives`).toBe(true);
    }

    // List no longer contains the revoked session.
    const list2 = await (await c1.request.get("/api/security/sessions")).json();
    expect(list2.sessions.some((s: { id: string }) => s.id === victimSid), "revoked session removed from list").toBe(false);

    // Cross-user isolation: a different user cannot revoke this user's session.
    const attacker = await browser.newContext();
    await signup(attacker, `attacker.${Date.now()}-${Math.round(Math.random() * 1e6)}@example.com`);
    const crossRevoke = await attacker.request.delete(`/api/security/sessions/${sids[1]}`, { data: { reason: "attack" } });
    expect(crossRevoke.status(), "cross-user revoke denied").toBe(404);
    expect(await sessionValid(contexts[1].request), "device 1 not collaterally revoked").toBe(true);

    // Logout-all from c1 terminates every remaining session of this user.
    const all = await c1.request.post("/api/auth/signout?scope=all", { headers: { accept: "application/json" } });
    expect(all.status()).toBe(200);
    for (const i of [0, 1, 3, 4]) {
      expect(await sessionValid(contexts[i].request), `device ${i} revoked by logout-all`).toBe(false);
    }

    // Audit trail records the selective revocation (re-login to read it).
    await signin(c1.request, email);
    const audit = await c1.request.get("/api/exports/audit");
    expect(audit.status()).toBe(200);
    expect((await audit.text()).toLowerCase(), "audit trail records revocation").toContain("revok");

    await Promise.all([...contexts, attacker].map((c) => c.close()));
  });
});
