import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PayPalAdapter } from "../../lib/billing/adapters/paypal";
import { RazorpayAdapter } from "../../lib/billing/adapters/razorpay";
import { StripeAdapter } from "../../lib/billing/adapters/stripe";
import {
  BILLING_PROVIDERS,
  configuredProviders,
  defaultBillingProvider,
} from "../../lib/billing/registry";
import { BillingProviderError, BillingUnsupportedError } from "../../lib/billing/types";

const ORIGINAL_ENV = { ...process.env };

function clearBillingEnv() {
  for (const key of Object.keys(process.env)) {
    if (
      key.startsWith("RAZORPAY_") ||
      key.startsWith("PAYPAL_") ||
      key.startsWith("STRIPE_") ||
      key === "BILLING_DEFAULT_PROVIDER"
    ) {
      delete process.env[key];
    }
  }
}

beforeEach(() => {
  clearBillingEnv();
});

afterEach(() => {
  vi.restoreAllMocks();
  process.env = { ...ORIGINAL_ENV };
});

describe("billing provider registry", () => {
  it("treats a provider as unconfigured when its credentials are absent", () => {
    expect(configuredProviders()).toEqual([]);
  });

  it("detects a provider only when the specific plan and cadence are configured", () => {
    process.env.RAZORPAY_KEY_ID = "rzp_test_key";
    process.env.RAZORPAY_KEY_SECRET = "secret";
    process.env.RAZORPAY_PLAN_GROWTH_MONTHLY = "plan_monthly";

    const adapter = new RazorpayAdapter();
    expect(adapter.isConfigured("growth", "monthly")).toBe(true);
    // Annual is a separate plan in Razorpay and was never configured.
    expect(adapter.isConfigured("growth", "annual")).toBe(false);
  });

  it("never defaults to Stripe when Stripe is unavailable in the region", () => {
    process.env.RAZORPAY_KEY_ID = "rzp_test_key";
    process.env.RAZORPAY_KEY_SECRET = "secret";

    expect(defaultBillingProvider()).toBe("razorpay");
  });

  it("honours an explicit configured default provider", () => {
    process.env.PAYPAL_CLIENT_ID = "id";
    process.env.PAYPAL_CLIENT_SECRET = "secret";
    process.env.RAZORPAY_KEY_ID = "rzp_test_key";
    process.env.RAZORPAY_KEY_SECRET = "secret";
    process.env.BILLING_DEFAULT_PROVIDER = "paypal";

    expect(defaultBillingProvider()).toBe("paypal");
  });

  it("ignores an explicit default that is not actually configured", () => {
    process.env.RAZORPAY_KEY_ID = "rzp_test_key";
    process.env.RAZORPAY_KEY_SECRET = "secret";
    process.env.BILLING_DEFAULT_PROVIDER = "stripe";

    expect(defaultBillingProvider()).toBe("razorpay");
  });

  it("prefers non-Stripe providers in the ordering", () => {
    expect(BILLING_PROVIDERS[0]).toBe("razorpay");
    expect(BILLING_PROVIDERS).toContain("paypal");
  });
});

describe("RazorpayAdapter", () => {
  beforeEach(() => {
    process.env.RAZORPAY_KEY_ID = "rzp_test_key";
    process.env.RAZORPAY_KEY_SECRET = "secret";
  });

  it("creates a subscription and returns the SUBSCRIPTION id, never the plan id", async () => {
    process.env.RAZORPAY_PLAN_GROWTH_ANNUAL = "plan_annual_growth";
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "sub_realsubscription", status: "created" }), { status: 200 }),
    );

    const result = await new RazorpayAdapter().createCheckout({
      planId: "growth",
      cadence: "annual",
      workspaceId: "ws_1",
      workspaceName: "Acme",
      userEmail: "ops@acme.test",
      appUrl: "https://app.terravyr.test",
    });

    expect(result.kind).toBe("embedded");
    if (result.kind !== "embedded") throw new Error("expected embedded checkout");

    // This is the regression: the annual path previously handed Razorpay a plan
    // id as subscription_id, which fails at the checkout modal.
    expect(result.options.subscription_id).toBe("sub_realsubscription");
    expect(result.options.subscription_id).not.toBe("plan_annual_growth");

    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(String((init as RequestInit).body));
    expect(body.plan_id).toBe("plan_annual_growth");
    expect(body.notes.workspaceId).toBe("ws_1");
    expect(body.notes.cadence).toBe("annual");
  });

  it("uses a yearly cycle budget for annual plans instead of the monthly count", async () => {
    process.env.RAZORPAY_PLAN_GROWTH_ANNUAL = "plan_annual_growth";
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "sub_1", status: "created" }), { status: 200 }),
    );

    await new RazorpayAdapter().createCheckout({
      planId: "growth",
      cadence: "annual",
      workspaceId: "ws_1",
      workspaceName: "Acme",
      userEmail: "ops@acme.test",
      appUrl: "https://app.terravyr.test",
    });

    const body = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body));
    expect(body.total_count).toBe(10);
  });

  it("fails loudly when the requested plan is not configured", async () => {
    await expect(
      new RazorpayAdapter().createCheckout({
        planId: "scale",
        cadence: "annual",
        workspaceId: "ws_1",
        workspaceName: "Acme",
        userEmail: "ops@acme.test",
        appUrl: "https://app.terravyr.test",
      }),
    ).rejects.toBeInstanceOf(BillingProviderError);
  });

  it("surfaces provider errors instead of silently succeeding", async () => {
    process.env.RAZORPAY_PLAN_GROWTH_MONTHLY = "plan_monthly";
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: { description: "invalid plan" } }), { status: 400 }),
    );

    await expect(
      new RazorpayAdapter().createCheckout({
        planId: "growth",
        cadence: "monthly",
        workspaceId: "ws_1",
        workspaceName: "Acme",
        userEmail: "ops@acme.test",
        appUrl: "https://app.terravyr.test",
      }),
    ).rejects.toBeInstanceOf(BillingProviderError);
  });

  it("sends Razorpay's integer cancel_at_cycle_end flag, not a boolean", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "sub_1", status: "active", current_end: 1800000000 }), { status: 200 }),
    );

    const result = await new RazorpayAdapter().cancel({
      providerSubscriptionId: "sub_1",
      atPeriodEnd: true,
    });

    const body = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body));
    expect(body.cancel_at_cycle_end).toBe(1);
    expect(result.cancelAtPeriodEnd).toBe(true);
    expect(result.currentPeriodEnd).toBeInstanceOf(Date);
  });

  it("reports unsupported operations as 409 rather than crashing", async () => {
    const adapter = new RazorpayAdapter();
    expect(adapter.capabilities.changePlan).toBe(false);

    await expect(
      adapter.changePlan({ providerSubscriptionId: "sub_1", toPlan: "scale", cadence: "monthly", prorate: true }),
    ).rejects.toBeInstanceOf(BillingUnsupportedError);

    await expect(adapter.resume("sub_1")).rejects.toBeInstanceOf(BillingUnsupportedError);
    await expect(adapter.portalUrl()).rejects.toBeInstanceOf(BillingUnsupportedError);
  });
});

describe("PayPalAdapter", () => {
  beforeEach(() => {
    process.env.PAYPAL_CLIENT_ID = "client";
    process.env.PAYPAL_CLIENT_SECRET = "secret";
  });

  function mockPayPal(responses: Array<{ body: unknown; status?: number }>) {
    const queue = [...responses];
    return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/v1/oauth2/token")) {
        return new Response(JSON.stringify({ access_token: "token" }), { status: 200 });
      }
      const next = queue.shift() ?? { body: {}, status: 200 };
      return new Response(JSON.stringify(next.body), { status: next.status ?? 200 });
    });
  }

  it("returns the approval URL for a redirect checkout", async () => {
    process.env.PAYPAL_PLAN_GROWTH_MONTHLY = "P-GROWTH";
    mockPayPal([
      {
        body: {
          id: "I-SUB1",
          status: "APPROVAL_PENDING",
          links: [{ href: "https://paypal.test/approve/I-SUB1", rel: "approve" }],
        },
      },
    ]);

    const result = await new PayPalAdapter().createCheckout({
      planId: "growth",
      cadence: "monthly",
      workspaceId: "ws_9",
      workspaceName: "Acme",
      userEmail: "ops@acme.test",
      appUrl: "https://app.terravyr.test",
    });

    expect(result.kind).toBe("redirect");
    if (result.kind !== "redirect") throw new Error("expected redirect checkout");
    expect(result.url).toBe("https://paypal.test/approve/I-SUB1");
  });

  it("encodes workspace, plan and cadence into custom_id for webhook attribution", async () => {
    process.env.PAYPAL_PLAN_SCALE_ANNUAL = "P-SCALE-Y";
    const fetchMock = mockPayPal([
      { body: { id: "I-SUB2", status: "APPROVAL_PENDING", links: [{ href: "https://paypal.test/a", rel: "approve" }] } },
    ]);

    await new PayPalAdapter().createCheckout({
      planId: "scale",
      cadence: "annual",
      workspaceId: "ws_42",
      workspaceName: "Acme",
      userEmail: "ops@acme.test",
      appUrl: "https://app.terravyr.test",
    });

    const subscriptionCall = fetchMock.mock.calls.find(([url]) =>
      String(url).includes("/v1/billing/subscriptions"),
    );
    const body = JSON.parse(String((subscriptionCall?.[1] as RequestInit).body));
    expect(body.custom_id).toBe("ws_42:scale:annual");
    expect(body.plan_id).toBe("P-SCALE-Y");
  });

  it("errors when PayPal omits the approval link", async () => {
    process.env.PAYPAL_PLAN_GROWTH_MONTHLY = "P-GROWTH";
    mockPayPal([{ body: { id: "I-SUB3", status: "APPROVAL_PENDING", links: [] } }]);

    await expect(
      new PayPalAdapter().createCheckout({
        planId: "growth",
        cadence: "monthly",
        workspaceId: "ws_9",
        workspaceName: "Acme",
        userEmail: "ops@acme.test",
        appUrl: "https://app.terravyr.test",
      }),
    ).rejects.toBeInstanceOf(BillingProviderError);
  });

  it("tolerates the 204 No Content response PayPal returns from cancel", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/v1/oauth2/token")) {
        return new Response(JSON.stringify({ access_token: "token" }), { status: 200 });
      }
      if (url.endsWith("/cancel")) return new Response(null, { status: 204 });
      return new Response(
        JSON.stringify({ id: "I-SUB1", status: "CANCELLED", billing_info: { next_billing_time: "2027-01-01T00:00:00Z" } }),
        { status: 200 },
      );
    });

    const result = await new PayPalAdapter().cancel({
      providerSubscriptionId: "I-SUB1",
      atPeriodEnd: false,
    });

    expect(result.status).toBe("CANCELLED");
    expect(result.currentPeriodEnd?.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });
});

describe("StripeAdapter", () => {
  it("stays available as a provider but is not implicitly configured", () => {
    expect(new StripeAdapter().isConfigured()).toBe(false);
    expect(new StripeAdapter().capabilities.hostedPortal).toBe(true);
  });
});
