import type { BillingProvider } from "@/lib/payments";
import { PayPalAdapter } from "@/lib/billing/adapters/paypal";
import { RazorpayAdapter } from "@/lib/billing/adapters/razorpay";
import { StripeAdapter } from "@/lib/billing/adapters/stripe";
import type { BillingAdapter, Cadence } from "@/lib/billing/types";

export const BILLING_PROVIDERS: readonly BillingProvider[] = ["razorpay", "paypal", "stripe"] as const;

const adapters: Record<BillingProvider, BillingAdapter> = {
  razorpay: new RazorpayAdapter(),
  paypal: new PayPalAdapter(),
  stripe: new StripeAdapter(),
};

/** Resolve the adapter for a provider. Adding a provider needs no route changes. */
export function billingAdapter(provider: BillingProvider): BillingAdapter {
  return adapters[provider];
}

/** Providers whose credentials are present in this environment. */
export function configuredProviders(planId?: string, cadence: Cadence = "monthly"): BillingProvider[] {
  return BILLING_PROVIDERS.filter((provider) => adapters[provider].isConfigured(planId, cadence));
}

/**
 * The provider a new checkout should default to.
 *
 * Stripe is not available in every region Terravyr sells into, so the default
 * is explicit configuration (BILLING_DEFAULT_PROVIDER) first, then the first
 * actually-configured provider in preference order — never a hardcoded
 * assumption that Stripe exists.
 */
export function defaultBillingProvider(planId?: string, cadence: Cadence = "monthly"): BillingProvider {
  const configured = process.env.BILLING_DEFAULT_PROVIDER as BillingProvider | undefined;
  if (configured && BILLING_PROVIDERS.includes(configured) && adapters[configured].isConfigured(planId, cadence)) {
    return configured;
  }
  return configuredProviders(planId, cadence)[0] ?? "razorpay";
}

/** Capability matrix for the UI, so the client never offers an unsupported action. */
export function billingCapabilityMatrix() {
  return BILLING_PROVIDERS.reduce(
    (acc, provider) => {
      acc[provider] = {
        ...adapters[provider].capabilities,
        configured: adapters[provider].isConfigured(),
      };
      return acc;
    },
    {} as Record<BillingProvider, Record<string, boolean>>,
  );
}
