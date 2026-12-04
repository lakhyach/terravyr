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
import { getStripe } from "@/lib/stripe";

export function stripePriceEnvKey(planId: string, cadence: Cadence) {
  return `STRIPE_PRICE_${billingPlan(planId).id.toUpperCase()}_${cadence === "annual" ? "ANNUAL" : "MONTHLY"}`;
}

/**
 * Stripe billing adapter.
 *
 * Retained as a first-class provider for regions where Stripe is available,
 * but it is no longer the implicit default anywhere in the application.
 */
export class StripeAdapter implements BillingAdapter {
  readonly provider = "stripe" as const;

  readonly capabilities: BillingCapabilities = {
    changePlan: true,
    cancel: true,
    resume: true,
    hostedPortal: true,
    proration: true,
  };

  isConfigured(planId?: string, cadence: Cadence = "monthly") {
    if (!process.env.STRIPE_SECRET_KEY) return false;
    if (!planId) return true;
    return Boolean(process.env[stripePriceEnvKey(planId, cadence)]);
  }

  async createCheckout(input: CheckoutInput): Promise<CheckoutResult> {
    const plan = billingPlan(input.planId);
    const priceEnvKey = stripePriceEnvKey(plan.id, input.cadence);
    const price = process.env[priceEnvKey];

    if (!price) {
      throw new BillingProviderError(
        "stripe",
        `Stripe ${input.cadence} price for ${plan.id} is not configured (${priceEnvKey}).`,
      );
    }

    const stripe = getStripe();
    const customer =
      input.customerId ||
      (
        await stripe.customers.create({
          email: input.userEmail,
          name: input.workspaceName,
          metadata: { workspaceId: input.workspaceId },
        })
      ).id;

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer,
      success_url: `${input.appUrl}/dashboard?checkout=success&provider=stripe&plan=${plan.id}&cadence=${input.cadence}`,
      cancel_url: `${input.appUrl}/billing?checkout=cancelled&provider=stripe`,
      line_items: [{ quantity: 1, price }],
      subscription_data: {
        metadata: { workspaceId: input.workspaceId, planId: plan.id, cadence: input.cadence },
      },
      metadata: { workspaceId: input.workspaceId, planId: plan.id, cadence: input.cadence },
    });

    if (!session.url) {
      throw new BillingProviderError("stripe", "Stripe did not return a checkout URL.");
    }

    return {
      kind: "redirect",
      provider: "stripe",
      url: session.url,
      cadence: input.cadence,
      // Stripe creates the subscription only after the hosted session is paid;
      // the webhook supplies the id.
      providerSubscriptionId: null,
    };
  }

  async changePlan(input: ChangePlanInput): Promise<SubscriptionSnapshot> {
    const plan = billingPlan(input.toPlan);
    const priceEnvKey = stripePriceEnvKey(plan.id, input.cadence);
    const price = process.env[priceEnvKey];

    if (!price) {
      throw new BillingProviderError(
        "stripe",
        `Stripe ${input.cadence} price for ${plan.id} is not configured (${priceEnvKey}).`,
      );
    }

    const stripe = getStripe();
    const current = await stripe.subscriptions.retrieve(input.providerSubscriptionId);
    const currentItem = current.items.data[0];
    if (!currentItem) {
      throw new BillingProviderError("stripe", "Stripe subscription has no billable items.");
    }

    const updated = await stripe.subscriptions.update(input.providerSubscriptionId, {
      items: [{ id: currentItem.id, price }],
      proration_behavior: input.prorate ? "create_prorations" : "none",
    });

    return toSnapshot(updated);
  }

  async cancel(input: CancelInput): Promise<SubscriptionSnapshot> {
    const stripe = getStripe();
    const updated = input.atPeriodEnd
      ? await stripe.subscriptions.update(input.providerSubscriptionId, {
          cancel_at_period_end: true,
          cancellation_details: { comment: input.reason?.slice(0, 500) },
        })
      : await stripe.subscriptions.cancel(input.providerSubscriptionId);

    return toSnapshot(updated);
  }

  async resume(providerSubscriptionId: string): Promise<SubscriptionSnapshot> {
    const stripe = getStripe();
    const updated = await stripe.subscriptions.update(providerSubscriptionId, {
      cancel_at_period_end: false,
    });
    return toSnapshot(updated);
  }

  async portalUrl(customerId: string, returnUrl: string): Promise<string> {
    if (!customerId) {
      throw new BillingUnsupportedError(
        "stripe",
        "hosted portal",
        "This workspace has no Stripe customer yet.",
      );
    }
    const stripe = getStripe();
    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
    });
    return session.url;
  }
}

type StripeSubscriptionLike = {
  id: string;
  status: string;
  cancel_at_period_end?: boolean;
  items: { data: Array<{ current_period_end?: number }> };
};

/**
 * Stripe moved `current_period_end` from the subscription onto the
 * subscription item, so read the item first and fall back to the legacy field.
 */
function toSnapshot(subscription: StripeSubscriptionLike): SubscriptionSnapshot {
  const periodEnd =
    subscription.items.data[0]?.current_period_end ??
    (subscription as unknown as { current_period_end?: number }).current_period_end;

  return {
    provider: "stripe",
    providerSubscriptionId: subscription.id,
    status: subscription.status,
    currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
    cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end),
  };
}
