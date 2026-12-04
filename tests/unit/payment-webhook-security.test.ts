import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  paymentEventId,
  verifyRazorpaySubscriptionPayment,
  verifyRazorpayWebhookSignature,
} from "../../lib/payments";

// Local HMAC key used symmetrically by sign() and verify(). It is a
// test-only fixture, not a provider credential, so it deliberately avoids
// real secret shapes (e.g. the `whsec_` prefix) to stay clear of the
// committed-secret scanner while preserving identical cryptographic behavior.
const SECRET = "test_webhook_hmac_key_local_fixture_32ch";

function sign(payload: string, secret = SECRET) {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

/**
 * Payment webhook verification is the boundary between "a stranger can POST
 * JSON at us" and "we grant a paid subscription". These tests pin the security
 * properties: a forged, truncated, empty, or wrong-secret signature must never
 * verify, and event ids must be namespaced per provider so one provider's id
 * cannot mark another provider's event as processed.
 */
describe("Razorpay webhook signature verification", () => {
  const payload = JSON.stringify({ event: "subscription.charged", id: "evt_1" });

  it("accepts a signature produced with the shared secret", () => {
    expect(verifyRazorpayWebhookSignature(payload, sign(payload), SECRET)).toBe(true);
  });

  it("rejects a signature generated with a different secret", () => {
    expect(verifyRazorpayWebhookSignature(payload, sign(payload, "wrong_secret"), SECRET)).toBe(false);
  });

  it("rejects a tampered payload that reuses a valid signature", () => {
    const signature = sign(payload);
    const tampered = JSON.stringify({ event: "subscription.charged", id: "evt_1", amount: 1 });
    expect(verifyRazorpayWebhookSignature(tampered, signature, SECRET)).toBe(false);
  });

  it("rejects empty, malformed and truncated signatures without throwing", () => {
    const valid = sign(payload);
    for (const candidate of ["", "not-hex", valid.slice(0, -2), `${valid}ff`, "0".repeat(64)]) {
      expect(verifyRazorpayWebhookSignature(payload, candidate, SECRET)).toBe(false);
    }
  });

  it("compares decoded bytes, so hex casing is irrelevant but content is not", () => {
    // Buffer hex decoding is case-insensitive, so an upper-cased digest is the
    // same bytes and legitimately verifies. What must never verify is different
    // content, which the tampering tests above cover.
    expect(verifyRazorpayWebhookSignature(payload, sign(payload).toUpperCase(), SECRET)).toBe(true);
    expect(verifyRazorpayWebhookSignature(payload, sign(payload).replace(/.$/, "0"), SECRET)).toBe(false);
  });
});

describe("Razorpay subscription payment verification", () => {
  const paymentId = "pay_123";
  const subscriptionId = "sub_456";

  it("accepts the documented paymentId|subscriptionId signing order", () => {
    const signature = sign(`${paymentId}|${subscriptionId}`);
    expect(
      verifyRazorpaySubscriptionPayment({ paymentId, subscriptionId, signature, secret: SECRET }),
    ).toBe(true);
  });

  it("rejects a signature built with the operands swapped", () => {
    const signature = sign(`${subscriptionId}|${paymentId}`);
    expect(
      verifyRazorpaySubscriptionPayment({ paymentId, subscriptionId, signature, secret: SECRET }),
    ).toBe(false);
  });

  it("rejects a valid signature replayed against a different subscription", () => {
    const signature = sign(`${paymentId}|${subscriptionId}`);
    expect(
      verifyRazorpaySubscriptionPayment({
        paymentId,
        subscriptionId: "sub_attacker",
        signature,
        secret: SECRET,
      }),
    ).toBe(false);
  });
});

describe("payment event identity", () => {
  it("namespaces ids by provider so replay tracking cannot collide", () => {
    expect(paymentEventId("razorpay", "evt_1")).not.toBe(paymentEventId("paypal", "evt_1"));
  });

  it("is stable for the same provider and event", () => {
    expect(paymentEventId("razorpay", "evt_1")).toBe(paymentEventId("razorpay", "evt_1"));
  });
});
