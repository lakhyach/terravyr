/**
 * Revenue Certification — real Stripe webhook processing + entitlement updates.
 *
 * The hosted Stripe Checkout page cannot be browser-automated deterministically,
 * but the webhook is what actually grants/changes/cancels a plan. We send REAL
 * Stripe-signed events to /api/webhooks/stripe (HMAC with STRIPE_WEBHOOK_SECRET)
 * and verify the subscription + entitlement state update correctly.
 */
import { test, expect, type APIRequestContext } from "@playwright/test";
import { config } from "dotenv";
import { Client } from "pg";
import crypto from "node:crypto";

config({ path: ".env.local" });

const PASSWORD = "EvidencePass123!";
const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET;

function stripeSignature(payload: string, secret: string): string {
  const t = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex");
  return `t=${t},v1=${sig}`;
}

async function postWebhook(request: APIRequestContext, event: object, secret: string, badSig = false) {
  const payload = JSON.stringify(event);
  const signature = badSig ? "t=1,v1=deadbeef" : stripeSignature(payload, secret);
  return request.post("/api/webhooks/stripe", {
    data: payload,
    headers: { "stripe-signature": signature, "content-type": "application/json" },
  });
}

async function signup(request: APIRequestContext, email: string) {
  const res = await request.post("/api/auth/signup", {
    multipart: { name: "Revenue Owner", email, password: PASSWORD, company: `Revenue Co ${Date.now()}`, commodity: "Coffee", region: "India, EU" },
    maxRedirects: 0,
  });
  expect([303, 409], await res.text()).toContain(res.status());
}

async function planState(request: APIRequestContext) {
  const res = await request.get("/api/usage/status");
  expect(res.status(), "usage/status").toBe(200);
  const b = await res.json();
  return { planId: b.planId as string, status: b.subscriptionStatus as string };
}

test.describe("Revenue Certification — Stripe webhook lifecycle", () => {
  test.setTimeout(180_000);
  test.skip(!WEBHOOK_SECRET, "STRIPE_WEBHOOK_SECRET not configured in .env.local");

  test("checkout → upgrade → cancel propagate through webhooks to entitlements", async ({ browser }) => {
    const secret = WEBHOOK_SECRET!;
    const stamp = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const email = `revenue.${stamp}@example.com`;
    const subId = `sub_test_${stamp}`;

    const ctx = await browser.newContext();
    await signup(ctx.request, email);

    // Resolve workspace id (webhook events carry it in metadata).
    const db = new Client({ connectionString: process.env.DATABASE_URL });
    await db.connect();
    let workspaceId = "";
    try {
      const r = await db.query(
        `SELECT m."workspaceId" AS wid FROM "Membership" m JOIN "User" u ON u.id=m."userId" WHERE u.email=$1 LIMIT 1`,
        [email],
      );
      workspaceId = r.rows[0].wid as string;
    } finally {
      await db.end();
    }
    expect(workspaceId).toBeTruthy();

    // Baseline: brand-new workspace is on trial.
    const base = await planState(ctx.request);
    expect(base.planId, "starts on trial").toBe("trial");

    // 1. Invalid signature is rejected.
    const bad = await postWebhook(ctx.request, { id: `evt_bad_${stamp}`, type: "checkout.session.completed", data: { object: {} } }, secret, true);
    expect(bad.status(), "invalid signature rejected").toBe(400);

    // 2. checkout.session.completed → Starter plan granted.
    const checkoutEvt = {
      id: `evt_checkout_${stamp}`,
      object: "event",
      type: "checkout.session.completed",
      created: Math.floor(Date.now() / 1000),
      data: { object: { id: `cs_${stamp}`, metadata: { workspaceId, planId: "starter" }, subscription: subId } },
    };
    const checkout = await postWebhook(ctx.request, checkoutEvt, secret);
    expect(checkout.status(), await checkout.text()).toBe(200);
    expect((await checkout.json()).received).toBe(true);

    let state = await planState(ctx.request);
    expect(state.planId, "Starter granted via webhook").toBe("starter");
    expect(state.status).toBe("active");

    // 3. Idempotency: replaying the same event is deduped (no double-processing).
    const replay = await postWebhook(ctx.request, checkoutEvt, secret);
    expect(replay.status()).toBe(200);
    expect((await replay.json()).deduped, "duplicate event deduped").toBe(true);

    // 4. Upgrade Starter → Growth via customer.subscription.updated.
    const periodEnd = Math.floor(Date.now() / 1000) + 30 * 24 * 3600;
    const upgradeEvt = {
      id: `evt_upgrade_${stamp}`,
      object: "event",
      type: "customer.subscription.updated",
      created: Math.floor(Date.now() / 1000),
      data: { object: { id: subId, status: "active", metadata: { workspaceId, planId: "growth" }, current_period_end: periodEnd, items: { data: [{ current_period_end: periodEnd }] } } },
    };
    const upgrade = await postWebhook(ctx.request, upgradeEvt, secret);
    expect(upgrade.status()).toBe(200);
    state = await planState(ctx.request);
    expect(state.planId, "upgraded to Growth").toBe("growth");

    // 5. Cancellation → entitlements revert to trial, status canceled.
    const cancelEvt = {
      id: `evt_cancel_${stamp}`,
      object: "event",
      type: "customer.subscription.updated",
      created: Math.floor(Date.now() / 1000),
      data: { object: { id: subId, status: "canceled", metadata: { workspaceId, planId: "growth" } } },
    };
    const cancel = await postWebhook(ctx.request, cancelEvt, secret);
    expect(cancel.status()).toBe(200);
    state = await planState(ctx.request);
    expect(state.status, "subscription canceled").toBe("canceled");
    expect(state.planId, "entitlements revert to trial after cancel").toBe("trial");

    // 6. Audit trail recorded the billing events.
    const audit = await ctx.request.get("/api/exports/audit");
    expect(audit.status()).toBe(200);
    expect((await audit.text()), "audit trail records subscription events").toContain("Subscription");

    await ctx.close();
  });
});
