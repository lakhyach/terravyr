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
import { billingPlan } from "@/lib/payments";

const RAZORPAY_API_URL = "https://api.razorpay.com/v1";

function credentials() {
  return requireEnv(["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"], "Razorpay billing");
}

function authHeader(keyId: string, keySecret: string) {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
}

export function razorpayPlanEnvKey(planId: string, cadence: Cadence) {
  return `RAZORPAY_PLAN_${billingPlan(planId).id.toUpperCase()}_${cadence === "annual" ? "ANNUAL" : "MONTHLY"}`;
}

async function razorpayRequest<T>(
  path: string,
  init: RequestInit & { label: string },
): Promise<T> {
  const { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET } = credentials();
  const { label, ...requestInit } = init;
  const response = await fetch(`${RAZORPAY_API_URL}${path}`, {
    ...requestInit,
    headers: {
      Authorization: authHeader(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET),
      "Content-Type": "application/json",
      ...(requestInit.headers ?? {}),
    },
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new BillingProviderError(
      "razorpay",
      `${label} failed with ${response.status}${text ? `: ${text.slice(0, 300)}` : ""}`,
    );
  }

  return (await response.json()) as T;
}

type RazorpaySubscription = {
  id: string;
  status: string;
  plan_id?: string;
  current_end?: number | null;
  end_at?: number | null;
  short_url?: string;
};

function toDate(value?: number | null) {
  return value ? new Date(value * 1000) : null;
}

function snapshot(subscription: RazorpaySubscription): SubscriptionSnapshot {
  return {
    provider: "razorpay",
    providerSubscriptionId: subscription.id,
    status: subscription.status,
    currentPeriodEnd: toDate(subscription.current_end ?? subscription.end_at),
    // Razorpay reports a cancelled-at-cycle-end subscription as still active
    // until the cycle closes, so this is derived by the caller from status.
    cancelAtPeriodEnd: subscription.status === "cancelled",
  };
}

/**
 * Razorpay billing adapter (primary provider for India / non-Stripe regions).
 *
 * Razorpay has no in-place plan swap and no hosted customer portal, so those
 * capabilities are reported false and the routes surface an actionable 409
 * instead of failing at runtime.
 */
export class RazorpayAdapter implements BillingAdapter {
  readonly provider = "razorpay" as const;

  readonly capabilities: BillingCapabilities = {
    changePlan: false,
    cancel: true,
    resume: false,
    hostedPortal: false,
    proration: false,
  };

  isConfigured(planId?: string, cadence: Cadence = "monthly") {
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) return false;
    if (!planId) return true;
    return Boolean(process.env[razorpayPlanEnvKey(planId, cadence)]);
  }

  async createCheckout(input: CheckoutInput): Promise<CheckoutResult> {
    const { RAZORPAY_KEY_ID } = credentials();
    const plan = billingPlan(input.planId);
    const planEnvKey = razorpayPlanEnvKey(plan.id, input.cadence);
    const razorpayPlanId = process.env[planEnvKey];

    if (!razorpayPlanId) {
      throw new BillingProviderError(
        "razorpay",
        `Razorpay ${input.cadence} plan for ${plan.id} is not configured (${planEnvKey}).`,
      );
    }

    // total_count is the number of billing cycles. Annual plans bill once per
    // year, so the same cycle budget would silently cap the subscription at a
    // different horizon than monthly. Keep the horizon in years, not cycles.
    const cycles = input.cadence === "annual"
      ? Number(process.env.RAZORPAY_TOTAL_COUNT_ANNUAL || 10)
      : Number(process.env.RAZORPAY_TOTAL_COUNT || 120);

    const subscription = await razorpayRequest<RazorpaySubscription>("/subscriptions", {
      label: "Razorpay subscription create",
      method: "POST",
      body: JSON.stringify({
        plan_id: razorpayPlanId,
        total_count: cycles,
        quantity: 1,
        customer_notify: 1,
        notes: {
          workspaceId: input.workspaceId,
          planId: plan.id,
          cadence: input.cadence,
          workspaceName: input.workspaceName,
          email: input.userEmail,
        },
      }),
    });

    return {
      kind: "embedded",
      provider: "razorpay",
      cadence: input.cadence,
      providerSubscriptionId: subscription.id,
      options: {
        key: RAZORPAY_KEY_ID,
        // Must be the created subscription id — never the plan id.
        subscription_id: subscription.id,
        name: "Terravyr",
        description: `${plan.name} workspace subscription (${input.cadence})`,
        prefill: {
          name: input.userName ?? input.workspaceName,
          email: input.userEmail,
        },
        notes: {
          workspaceId: input.workspaceId,
          planId: plan.id,
          cadence: input.cadence,
        },
        theme: { color: "#0f6b3f" },
      },
    };
  }

  async changePlan(_input: ChangePlanInput): Promise<SubscriptionSnapshot> {
    throw new BillingUnsupportedError(
      "razorpay",
      "plan change",
      "Razorpay cannot swap a plan in place. Cancel the current subscription and start a new one on the target plan.",
    );
  }

  async cancel(input: CancelInput): Promise<SubscriptionSnapshot> {
    const cancelled = await razorpayRequest<RazorpaySubscription>(
      `/subscriptions/${encodeURIComponent(input.providerSubscriptionId)}/cancel`,
      {
        label: "Razorpay subscription cancel",
        method: "POST",
        // cancel_at_cycle_end is Razorpay's 0/1 flag, not a boolean.
        body: JSON.stringify({ cancel_at_cycle_end: input.atPeriodEnd ? 1 : 0 }),
      },
    );

    return {
      ...snapshot(cancelled),
      cancelAtPeriodEnd: input.atPeriodEnd,
    };
  }

  async resume(_providerSubscriptionId: string): Promise<SubscriptionSnapshot> {
    throw new BillingUnsupportedError(
      "razorpay",
      "resume",
      "Razorpay cannot resume a cancelled subscription. Start a new subscription instead.",
    );
  }

  async portalUrl(): Promise<string> {
    throw new BillingUnsupportedError(
      "razorpay",
      "hosted portal",
      "Razorpay has no hosted customer portal. Manage the subscription inside Terravyr.",
    );
  }

  /** Fetch current provider-side state (used to reconcile after webhooks). */
  async fetchSubscription(providerSubscriptionId: string): Promise<SubscriptionSnapshot> {
    const subscription = await razorpayRequest<RazorpaySubscription>(
      `/subscriptions/${encodeURIComponent(providerSubscriptionId)}`,
      { label: "Razorpay subscription fetch", method: "GET" },
    );
    return snapshot(subscription);
  }
}
