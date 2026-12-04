/**
 * Phase 6 — Session Security Certification (real multi-device sessions).
 *
 * Proves server-side session revocation on top of JWT cookies: logout-all-devices
 * immediately invalidates every device's session (API + dashboard + SSE), with
 * no stale access, and re-login issues a fresh valid session.
 */
import { test, expect, type APIRequestContext, type BrowserContext } from "@playwright/test";

const PASSWORD = "EvidencePass123!";

async function signup(ctx: BrowserContext, email: string) {
  const res = await ctx.request.post("/api/auth/signup", {
    multipart: { name: "Session Owner", email, password: PASSWORD, company: `Session Co ${Date.now()}`, commodity: "Coffee", region: "India, EU" },
    maxRedirects: 0,
  });
  expect([303, 409], await res.text()).toContain(res.status());
}

async function signin(request: APIRequestContext, email: string) {
  const res = await request.post("/api/auth/signin", { form: { email, password: PASSWORD }, maxRedirects: 0 });
  expect(res.status(), `signin ${email}`).toBe(303);
}

/** A simple "is my session valid" probe (200 valid, 401 invalid). */
async function sessionValid(request: APIRequestContext): Promise<boolean> {
  const res = await request.get("/api/usage/status", { maxRedirects: 0 });
  return res.status() === 200;
}

test.describe("Phase 6 — Session security", () => {
  test.setTimeout(180_000);

  test("logout-all-devices immediately revokes every device session", async ({ browser }) => {
    const email = `session.${Date.now()}-${Math.round(Math.random() * 1e6)}@example.com`;

    // Device A (signup) and Device B (separate context, sign in as same user).
    const deviceA = await browser.newContext();
    await signup(deviceA, email);
    const deviceB = await browser.newContext();
    await signin(deviceB.request, email);

    // Both devices have valid concurrent sessions.
    expect(await sessionValid(deviceA.request), "device A valid before").toBe(true);
    expect(await sessionValid(deviceB.request), "device B valid before").toBe(true);

    // Device A triggers logout-all-devices.
    const revoke = await deviceA.request.post("/api/auth/signout?scope=all", {
      headers: { accept: "application/json" },
    });
    expect(revoke.status()).toBe(200);
    expect((await revoke.json()).scope).toBe("all");

    // BOTH devices are now denied immediately — no stale access.
    expect(await sessionValid(deviceA.request), "device A revoked").toBe(false);
    expect(await sessionValid(deviceB.request), "device B revoked").toBe(false);

    // Re-login on device B issues a fresh, valid session.
    await signin(deviceB.request, email);
    expect(await sessionValid(deviceB.request), "device B re-login valid").toBe(true);

    await deviceA.close();
    await deviceB.close();
  });

  test("a revoked session cannot establish a realtime SSE connection", async ({ browser }) => {
    const email = `session.sse.${Date.now()}-${Math.round(Math.random() * 1e6)}@example.com`;
    const ctx = await browser.newContext();
    await signup(ctx, email);
    const page = await ctx.newPage();
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });

    // Before revocation: SSE connects and emits the "connected" hello.
    const before = await page.evaluate(
      () => new Promise<string>((resolve) => {
        const es = new EventSource("/api/realtime/stream");
        es.onmessage = (e) => { es.close(); resolve(String(e.data)); };
        setTimeout(() => { es.close(); resolve("TIMEOUT"); }, 8000);
      }),
    );
    expect(before, "SSE connects before revoke").toContain("connected");

    // Revoke all sessions.
    const revoke = await ctx.request.post("/api/auth/signout?scope=all", { headers: { accept: "application/json" } });
    expect(revoke.status()).toBe(200);

    // After revocation: a fresh SSE connection must NOT receive the connected hello
    // (the endpoint returns 401 for the now-stale session cookie).
    const after = await page.evaluate(
      () => new Promise<string>((resolve) => {
        const es = new EventSource("/api/realtime/stream");
        es.onmessage = (e) => { es.close(); resolve("GOT:" + String(e.data)); };
        es.onerror = () => { es.close(); resolve("ERROR"); };
        setTimeout(() => { es.close(); resolve("TIMEOUT"); }, 8000);
      }),
    );
    expect(after, `SSE after revoke: ${after}`).not.toContain("connected");

    await ctx.close();
  });
});
