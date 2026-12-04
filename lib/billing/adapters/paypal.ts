import { requireEnv } from "@/lib/env";
import {
  BillingProviderError,
  BillingUnsupportedError,
  type BillingAdapter,
  type BillingCapabilities,
  type Cadence,
  type CancelInput,
  type ChangePlanInput,
  type CheckoutInput,
  type CheckoutResult,
  type SubscriptionSnapshot,
} from "@/lib/billing/types";
import { billingPlan, paypalAccessToken, paypalBaseUrl } from "@/lib/payments";

export function paypalPlanEnvKey(planId: string, cadence: Cadence) {
  return `PAYPAL_PLAN_${billingPlan(planId).id.toUpperCase()}_${cadence === "annual" ? "ANNUAL" : "MONTHLY"}`;
}

type PayPalSubscription = {
  id: string;
  status: string;
  plan_id?: string;
  billing_info?: { next_billing_time?: string };
  links?: Array<{ href: string; rel: string; method?: string }>;
};

async function paypalRequest<T>(
  path: string,
  init: RequestInit & { label: string; allowEmpty?: boolean },
): Promise<T> {
  const token = await paypalAccessToken();
  const { label, allowEmpty, ...requestInit } = init;
  const response = await fetch(`${paypalBaseUrl()}${path}`, {
    ...requestInit,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(requestInit.headers ?? {}),
    },
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new BillingProviderError(
      "paypal",
      `${label} failed with ${response.status}${text ? `: ${text.slice(0, 300)}` : ""}`,
    );
  }

  // PayPal returns 204 No Content for cancel/suspend/activate.
  if (allowEmpty && (response.status === 204 || response.headers.get("content-length") === "0")) {
    return {} as T;
  }

  return (await response.json()) as T;
}

function snapshot(subscription: PayPalSubscription): SubscriptionSnapshot {
  const nextBilling = subscription.billing_info?.next_billing_time;
  return {
    provider: "paypal",
    providerSubscriptionId: subscription.id,
    status: subscription.status,
    currentPeriodEnd: nextBilling ? new Date(nextBilling) : null,
    cancelAtPeriodEnd: subscription.status === "CANCELLED",
  };
}

/**
 * PayPal billing adapter.
 *
 * PayPal supports plan revision and cancellation through the API but has no
 * hosted portal equivalent to Stripe's, and cancellation is always immediate
 * (there is no cancel-at-period-end flag), which the routes surface honestly.
 */
export class PayPalAdapter implements BillingAdapter {
  readonly provider = "paypal" as const;

  readonly capabilities: BillingCapabilities = {
    changePlan: true,
    cancel: true,
    resume: true,
    hostedPortal: false,
    proration: false,
  };

  isConfigured(planId?: string, cadence: Cadence = "monthly") {
    if (!process.env.PAYPAL_CLIENT_ID || !process.env.PAYPAL_CLIENT_SECRET) return false;
    if (!planId) return true;
    return Boolean(process.env[paypalPlanEnvKey(planId, cadence)]);
  }

  async createCheckout(input: CheckoutInput): Promise<CheckoutResult> {
    requireEnv(["PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET"], "PayPal billing");
    const plan = billingPlan(input.planId);
    const planEnvKey = paypalPlanEnvKey(plan.id, input.cadence);
    const paypalPlanId = process.env[planEnvKey];

    if (!paypalPlanId) {
      throw new BillingProviderError(
        "paypal",
        `PayPal ${input.cadence} plan for ${plan.id} is not configured (${planEnvKey}).`,
      );
    }

    const [givenName, ...surname] = (input.userName || input.workspaceName || "Terravyr Operator").split(" ");

    const subscription = await paypalRequest<PayPalSubscription>("/v1/billing/subscriptions", {
      label: "PayPal subscription create",
      method: "POST",
      headers: {
        "PayPal-Request-Id": `${input.workspaceId}-${plan.id}-${input.cadence}-${Date.now()}`,
      },
      body: JSON.stringify({
        plan_id: paypalPlanId,
        // custom_id carries tenant context back through every webhook.
        custom_id: `${input.workspaceId}:${plan.id}:${input.cadence}`,
        subscriber: {
          name: {
            given_name: givenName || "Terravyr",
            surname: surname.join(" ") || "Operator",
          },
          email_address: input.userEmail,
        },
        application_context: {
          brand_name: "Terravyr",
          locale: "en-US",
          shipping_preference: "NO_SHIPPING",
          user_action: "SUBSCRIBE_NOW",
          return_url: `${input.appUrl}/dashboard?checkout=success&provider=paypal&plan=${plan.id}&cadence=${input.cadence}`,
          cancel_url: `${input.appUrl}/billing?checkout=cancelled&provider=paypal`,
        },
      }),
    });

    const approvalUrl = subscription.links?.find((link) => link.rel === "approve")?.href;
    if (!approvalUrl) {
      throw new BillingProviderError("paypal", "PayPal did not return an approval URL.");
    }

    return {
      kind: "redirect",
      provider: "paypal",
      url: approvalUrl,
      cadence: input.cadence,
      providerSubscriptionId: subscription.id,
    };
  }

  async changePlan(input: ChangePlanInput): Promise<SubscriptionSnapshot> {
    const plan = billingPlan(input.toPlan);
    const planEnvKey = paypalPlanEnvKey(plan.id, input.cadence);
    const paypalPlanId = process.env[planEnvKey];

    if (!paypalPlanId) {
      throw new BillingProviderError(
        "paypal",
        `PayPal ${input.cadence} plan for ${plan.id} is not configured (${planEnvKey}).`,
      );
    }

    // /revise returns the updated subscription, and for paid upgrades it can
    // return an approval link the subscriber must visit.
    const revised = await paypalRequest<PayPalSubscription>(
      `/v1/billing/subscriptions/${encodeURIComponent(input.providerSubscriptionId)}/revise`,
      {
        label: "PayPal subscription revise",
        method: "POST",
        body: JSON.stringify({ plan_id: paypalPlanId }),
      },
    );

    return snapshot({ ...revised, id: revised.id || input.providerSubscriptionId });
  }

  async cancel(input: CancelInput): Promise<SubscriptionSnapshot> {
    // PayPal cancellation is always immediate; there is no period-end flag.
    await paypalRequest<Record<string, never>>(
      `/v1/billing/subscriptions/${encodeURIComponent(input.providerSubscriptionId)}/cancel`,
      {
        label: "PayPal subscription cancel",
        method: "POST",
        allowEmpty: true,
        body: JSON.stringify({ reason: input.reason ?? "Cancelled by workspace admin." }),
      },
    );

    return this.fetchSubscription(input.providerSubscriptionId);
  }

  async resume(providerSubscriptionId: string): Promise<SubscriptionSnapshot> {
    await paypalRequest<Record<string, never>>(
      `/v1/billing/subscriptions/${encodeURIComponent(providerSubscriptionId)}/activate`,
      {
        label: "PayPal subscription activate",
        method: "POST",
        allowEmpty: true,
        body: JSON.stringify({ reason: "Reactivated by workspace admin." }),
      },
    );

    return this.fetchSubscription(providerSubscriptionId);
  }

  async portalUrl(): Promise<string> {
    throw new BillingUnsupportedError(
      "paypal",
      "hosted portal",
      "PayPal has no hosted billing portal. Manage the subscription inside Terravyr.",
    );
  }

  async fetchSubscription(providerSubscriptionId: string): Promise<SubscriptionSnapshot> {
    const subscription = await paypalRequest<PayPalSubscription>(
      `/v1/billing/subscriptions/${encodeURIComponent(providerSubscriptionId)}`,
      { label: "PayPal subscription fetch", method: "GET" },
    );
    return snapshot(subscription);
  }
}
