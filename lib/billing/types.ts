import type { BillingProvider } from "@/lib/payments";

/**
 * Provider-agnostic billing contract.
 *
 * Terravyr sells in regions where Stripe is unavailable, so no billing caller
 * may assume a specific processor. Routes depend on this contract and the
 * registry resolves the concrete adapter, making provider choice configuration
 * rather than branching. Adding a provider means implementing BillingAdapter
 * and registering it — no route changes.
 */

export type Cadence = "monthly" | "annual";

/** Capabilities differ per processor; callers must check before offering an action. */
export type BillingCapabilities = {
  changePlan: boolean;
  cancel: boolean;
  resume: boolean;
  hostedPortal: boolean;
  proration: boolean;
};

/** What the browser must do next to complete checkout. */
export type CheckoutResult =
  | {
      kind: "redirect";
      provider: BillingProvider;
      url: string;
      cadence: Cadence;
      /** Provider-side subscription id, persisted so webhooks can be reconciled. */
      providerSubscriptionId: string | null;
    }
  /**
   * Open an embedded SDK modal. `options.subscription_id` must be a real
   * provider subscription id — never a plan or price id.
   */
  | {
      kind: "embedded";
      provider: BillingProvider;
      options: Record<string, unknown>;
      cadence: Cadence;
      providerSubscriptionId: string;
    };

export type SubscriptionSnapshot = {
  provider: BillingProvider;
  providerSubscriptionId: string;
  status: string;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
};

export type CheckoutInput = {
  planId: string;
  cadence: Cadence;
  workspaceId: string;
  workspaceName: string;
  userEmail: string;
  userName?: string | null;
  appUrl: string;
  customerId?: string | null;
};

export type ChangePlanInput = {
  providerSubscriptionId: string;
  toPlan: string;
  cadence: Cadence;
  /** Prorate immediately (upgrade) or not (downgrade). */
  prorate: boolean;
};

export type CancelInput = {
  providerSubscriptionId: string;
  /** true = retain access until period end, false = cancel immediately. */
  atPeriodEnd: boolean;
  reason?: string;
};

/**
 * Thrown when a caller requests an action the provider cannot perform.
 * Routes translate this into an actionable 409 rather than a generic 500.
 */
export class BillingUnsupportedError extends Error {
  readonly statusCode = 409;
  readonly code = "billing_unsupported";
  constructor(
    readonly provider: BillingProvider,
    readonly operation: string,
    message?: string,
  ) {
    super(message ?? `${provider} does not support ${operation} through the API.`);
    this.name = "BillingUnsupportedError";
  }
}

/** Thrown when the provider is reachable but rejected the request. */
export class BillingProviderError extends Error {
  readonly statusCode = 502;
  readonly code = "billing_provider_error";
  constructor(
    readonly provider: BillingProvider,
    message: string,
  ) {
    super(message);
    this.name = "BillingProviderError";
  }
}

export interface BillingAdapter {
  readonly provider: BillingProvider;
  readonly capabilities: BillingCapabilities;

  /** True when every env var this adapter needs for the plan/cadence is present. */
  isConfigured(planId?: string, cadence?: Cadence): boolean;

  createCheckout(input: CheckoutInput): Promise<CheckoutResult>;
  changePlan(input: ChangePlanInput): Promise<SubscriptionSnapshot>;
  cancel(input: CancelInput): Promise<SubscriptionSnapshot>;
  resume(providerSubscriptionId: string): Promise<SubscriptionSnapshot>;
  portalUrl(customerId: string, returnUrl: string): Promise<string>;
}
