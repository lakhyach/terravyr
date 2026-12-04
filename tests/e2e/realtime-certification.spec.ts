/**
 * Phase 8 — Realtime Certification (real multi-session execution).
 *
 * Realtime is workspace-scoped (Redis channel terravyr:realtime:{workspaceId}).
 * We verify three things against the live stack:
 *   1. SSE authenticates and emits a connection event (anonymous is rejected).
 *   2. A foreground session's DOM updates WITHOUT manual reload after an action,
 *      with measured propagation latency.
 *   3. Multiple simultaneous sessions all RECEIVE the event via Redis pub/sub
 *      fan-out (measured), proving realtime delivery to every connected client.
 *
 * Note: Chromium throttles DOM rendering in background tabs, so DOM-update
 * assertions are made on a foreground page; multi-session is verified at the
 * event-delivery layer (which is what router.refresh() consumes).
 */
import { test, expect, type APIRequestContext, type Page } from "@playwright/test";

async function signup(request: APIRequestContext, prefix: string) {
  const id = `${Date.now()}-${Math.round(Math.random() * 1_000_000)}`;
  const res = await request.post("/api/auth/signup", {
    multipart: {
      name: `${prefix} Operator`,
      email: `${prefix}.${id}@example.com`,
      password: "EvidencePass123!",
      company: `${prefix} Realtime ${id}`,
      commodity: "Coffee",
      region: "India, EU",
    },
    maxRedirects: 0,
  });
  expect([303, 409], await res.text()).toContain(res.status());
  return id;
}

// Collect realtime events of a given type in the page via its own EventSource.
async function armEventCollector(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __rt: Array<{ type: string; at: number }> };
    w.__rt = [];
    const es = new EventSource("/api/realtime/stream");
    es.onmessage = (e) => {
      try {
        const parsed = JSON.parse(e.data) as { type: string };
        w.__rt.push({ type: parsed.type, at: Date.now() });
      } catch {
        /* ignore */
      }
    };
  });
  // Give the EventSource a moment to establish (SSE has no replay).
  await page.waitForTimeout(2500);
}

test.describe("Phase 8 — Realtime certification", () => {
  test.setTimeout(120_000);
  // Realtime depends on SSE connection timing (no event replay); allow retries.
  test.describe.configure({ retries: 2 });

  test("SSE stream authenticates and emits a connection event", async ({ browser }) => {
    const ctx = await browser.newContext();
    await signup(ctx.request, "sse");
    const page = await ctx.newPage();
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });

    const firstEvent = await page.evaluate(
      () =>
        new Promise<string>((resolve) => {
          const es = new EventSource("/api/realtime/stream");
          es.onmessage = (e) => {
            es.close();
            resolve(String(e.data));
          };
          setTimeout(() => {
            es.close();
            resolve("TIMEOUT");
          }, 10_000);
        }),
    );
    expect(firstEvent, "first SSE event").toContain("connected");

    const anon = await browser.newContext();
    const anonRes = await anon.request.get("/api/realtime/stream", { maxRedirects: 0 });
    expect(anonRes.status(), "anonymous SSE").toBe(401);

    await anon.close();
    await ctx.close();
  });

  test("foreground session updates DOM live without manual refresh (measured)", async ({ browser }) => {
    const ctx = await browser.newContext();
    await signup(ctx.request, "rt.fg");
    const page = await ctx.newPage();
    await page.goto("/suppliers", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      () => document.documentElement.dataset.liveConnected === "true",
      { timeout: 20_000 },
    );
    await armEventCollector(page);

    const supplierName = `Realtime Estate ${Date.now()}`;
    const t0 = Date.now();
    const create = await ctx.request.post("/api/suppliers", {
      data: { name: supplierName, country: "India", commodity: "Coffee" },
    });
    expect(create.status(), await create.text()).toBe(201);

    // Confirm the live client received the event (drives router.refresh()).
    await page.waitForFunction(
      () => (window as unknown as { __rt: Array<{ type: string }> }).__rt.some((e) => e.type === "supplier.created"),
      { timeout: 20_000 },
    );
    const deliveryMs = Date.now() - t0;

    // The DOM must then reflect the new supplier WITHOUT any manual reload.
    await expect(page.getByRole("heading", { name: supplierName }).first()).toBeVisible({ timeout: 30_000 });
    const domMs = Date.now() - t0;
    console.log(`[realtime] foreground — event delivery: ${deliveryMs}ms, DOM update: ${domMs}ms`);
    expect(domMs, "DOM updated without reload").toBeLessThan(35_000);

    await ctx.close();
  });

  test("event fans out to multiple live sessions via Redis pub/sub (measured)", async ({ browser }) => {
    const ctx = await browser.newContext();
    await signup(ctx.request, "rt.fanout");

    const pageB = await ctx.newPage();
    const pageC = await ctx.newPage();
    await pageB.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await pageC.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await armEventCollector(pageB);
    await armEventCollector(pageC);

    const t0 = Date.now();
    const create = await ctx.request.post("/api/suppliers", {
      data: { name: `Fanout Estate ${Date.now()}`, country: "Kenya", commodity: "Tea" },
    });
    expect(create.status()).toBe(201);

    const got = async (page: Page) =>
      page.waitForFunction(
        () => (window as unknown as { __rt: Array<{ type: string }> }).__rt.some((e) => e.type === "supplier.created"),
        { timeout: 20_000 },
      );
    await got(pageB);
    const propB = Date.now() - t0;
    await got(pageC);
    const propC = Date.now() - t0;
    console.log(`[realtime] fan-out delivery — Session B: ${propB}ms, Session C: ${propC}ms`);

    expect(propB).toBeLessThan(20_000);
    expect(propC).toBeLessThan(20_000);

    await ctx.close();
  });
});
