import { pricingPlans } from "@/lib/brand";

export const PLAN_IDS = ["starter", "growth", "scale", "enterprise"] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export type Cadence = "monthly" | "annual";

export type PlanTier = {
  id: PlanId;
  name: string;
  monthlyPrice: number;
  annualPrice: number;
  annualSavingsPct: number;
  description: string;
  isEnterprise?: boolean;
};

const TIER_RANK: Record<PlanId, number> = { starter: 0, growth: 1, scale: 2, enterprise: 3 };

export function planRank(planId: string): number {
  return TIER_RANK[planId as PlanId] ?? -1;
}

export function isPlanUpgrade(from: string, to: string) {
  return planRank(to) > planRank(from);
}

export function isPlanDowngrade(from: string, to: string) {
  return planRank(to) < planRank(from);
}

export function planFromId(planId: string) {
  return TIER_RANK[planId as PlanId] != null ? (planId as PlanId) : "growth";
}

export function stripePriceId(planId: string, cadence: Cadence = "monthly") {
  const plan = planFromId(planId);
  const suffix = cadence === "annual" ? "ANNUAL" : "MONTHLY";
  const key = `STRIPE_PRICE_${plan.toUpperCase()}_${suffix}`;
  return key;
}

export function razorpayPlanId(planId: string, cadence: Cadence = "monthly") {
  const plan = planFromId(planId);
  const suffix = cadence === "annual" ? "ANNUAL" : "MONTHLY";
  return `RAZORPAY_PLAN_${plan.toUpperCase()}_${suffix}`;
}

export function paypalPlanId(planId: string, cadence: Cadence = "monthly") {
  const plan = planFromId(planId);
  const suffix = cadence === "annual" ? "ANNUAL" : "MONTHLY";
  return `PAYPAL_PLAN_${plan.toUpperCase()}_${suffix}`;
}

export function annualSavings(planId: string) {
  const plan = TIER_DETAILS[planFromId(planId)];
  if (plan.monthlyPrice * 12 <= 0) return 0;
  return Math.round(((plan.monthlyPrice * 12 - plan.annualPrice) / (plan.monthlyPrice * 12)) * 100);
}

const TIER_DETAILS: Record<PlanId, PlanTier> = {
  starter: {
    id: "starter",
    name: "Starter",
    monthlyPrice: 49,
    annualPrice: 490,
    annualSavingsPct: 17,
    description: "For small exporters and processors proving one buyer-ready corridor.",
  },
  growth: {
    id: "growth",
    name: "Growth",
    monthlyPrice: 179,
    annualPrice: 1790,
    annualSavingsPct: 17,
    description: "For multi-origin teams standardizing evidence review across buyers.",
  },
  scale: {
    id: "scale",
    name: "Scale",
    monthlyPrice: 599,
    annualPrice: 5990,
    annualSavingsPct: 17,
    description: "For enterprise supply chains needing governance, volume, and integration depth.",
  },
  enterprise: {
    id: "enterprise",
    name: "Enterprise",
    monthlyPrice: 0, // Custom pricing — contact sales
    annualPrice: 0,
    annualSavingsPct: 20,
    description: "For large operators requiring SSO, SCIM, dedicated SLAs, white-label reports, and EU data residency.",
    isEnterprise: true,
  },
};

export function planTierDetails(planId: string): PlanTier {
  return TIER_DETAILS[planFromId(planId)];
}

export const ANNUAL_DISCOUNT_PCT = 17;

// ─── Plan Feature Matrix ────────────────────────────────────────────────────

export type PlanFeature = {
  label: string;
  description?: string;
  starter: string | boolean;
  growth: string | boolean;
  scale: string | boolean;
  enterprise: string | boolean;
};

export const PLAN_FEATURES: PlanFeature[] = [
  // Core
  { label: "Suppliers", starter: "Up to 10", growth: "Up to 50", scale: "Unlimited", enterprise: "Unlimited" },
  { label: "Production plots", starter: "Up to 30", growth: "Up to 200", scale: "Unlimited", enterprise: "Unlimited" },
  { label: "Evidence documents", starter: "Up to 100", growth: "Up to 1,000", scale: "Unlimited", enterprise: "Unlimited" },
  { label: "Team members", starter: "3", growth: "10", scale: "Unlimited", enterprise: "Unlimited" },
  { label: "Audit packs (reports)", starter: "5/month", growth: "Unlimited", scale: "Unlimited", enterprise: "Unlimited" },
  // AI
  { label: "AI extraction credits", starter: "300/mo", growth: "3,000/mo", scale: "20,000/mo", enterprise: "Custom" },
  { label: "AI Compliance Copilot", starter: false, growth: true, scale: true, enterprise: true },
  { label: "AI Risk Analyst", starter: false, growth: true, scale: true, enterprise: true },
  { label: "AI DDS Generator", starter: false, growth: false, scale: true, enterprise: true },
  { label: "AI Evidence Reviewer", starter: false, growth: true, scale: true, enterprise: true },
  // Geospatial
  { label: "Traceability map", starter: true, growth: true, scale: true, enterprise: true },
  { label: "GFW deforestation alerts", starter: false, growth: true, scale: true, enterprise: true },
  { label: "Geospatial risk scoring", starter: false, growth: true, scale: true, enterprise: true },
  // Integrations
  { label: "Supplier portal", starter: true, growth: true, scale: true, enterprise: true },
  { label: "TRACES NT submission", starter: false, growth: false, scale: true, enterprise: true },
  { label: "API access", starter: false, growth: "Read only", scale: "Full", enterprise: "Full + webhooks" },
  { label: "Webhook events", starter: false, growth: false, scale: true, enterprise: true },
  { label: "Slack notifications", starter: false, growth: false, scale: true, enterprise: true },
  { label: "MCP server", starter: false, growth: false, scale: false, enterprise: true },
  // Compliance & governance
  { label: "Approval workflows", starter: false, growth: false, scale: true, enterprise: true },
  { label: "Evidence lifecycle & legal hold", starter: false, growth: true, scale: true, enterprise: true },
  { label: "⌘K command bar", starter: true, growth: true, scale: true, enterprise: true },
  { label: "Audit log", starter: true, growth: true, scale: true, enterprise: true },
  { label: "Evidence retention (5yr)", starter: false, growth: true, scale: true, enterprise: true },
  // Reports
  { label: "PDF audit pack", starter: "Basic", growth: "Full", scale: "Premium + watermark", enterprise: "White-label" },
  { label: "Board report template", starter: false, growth: false, scale: true, enterprise: true },
  { label: "Excel export", starter: true, growth: true, scale: true, enterprise: true },
  // Enterprise
  { label: "SSO / SAML", starter: false, growth: false, scale: false, enterprise: true },
  { label: "SCIM provisioning", starter: false, growth: false, scale: false, enterprise: true },
  { label: "EU data residency", starter: false, growth: false, scale: false, enterprise: true },
  { label: "Dedicated SLA (99.9%)", starter: false, growth: false, scale: false, enterprise: true },
  { label: "Custom subdomain", starter: false, growth: false, scale: false, enterprise: true },
  { label: "DPA + subprocessor NDA", starter: false, growth: true, scale: true, enterprise: true },
  { label: "Priority support", starter: false, growth: false, scale: "Business hours", enterprise: "24/7" },
];

export function getFeatureValue(planId: string, featureLabel: string): string | boolean {
  const feature = PLAN_FEATURES.find((f) => f.label === featureLabel);
  if (!feature) return false;
  return feature[planFromId(planId) as keyof PlanFeature] as string | boolean;
}

/**
 * Usage limits for a plan.
 *
 * These are derived from `pricingPlans` in lib/brand.ts, which is the single
 * source of truth actually enforced by lib/entitlements.ts. A second hardcoded
 * limit table used to live here and disagreed with it (starter allowed 10
 * suppliers here vs 50 there), so any future caller would have enforced quotas
 * that contradicted the published pricing page. `null` means unlimited.
 */
export function getPlanUsageLimits(planId: string): {
  suppliers: number | null;
  plots: number | null;
  documents: number | null;
  members: number | null;
  aiCredits: number | null;
  reportsPerMonth: number | null;
} {
  const resolved = planFromId(planId);

  // Enterprise is negotiated per contract and is not in the published catalog.
  if (resolved === "enterprise") {
    return {
      suppliers: null,
      plots: null,
      documents: null,
      members: null,
      aiCredits: null,
      reportsPerMonth: null,
    };
  }

  const plan = pricingPlans.find((item) => item.id === resolved);
  if (!plan) {
    throw new Error(`Missing pricing packaging for plan "${resolved}".`);
  }

  return {
    suppliers: plan.usage.suppliers,
    plots: plan.usage.plots,
    documents: plan.usage.documents,
    members: plan.usage.seats,
    aiCredits: plan.usage.aiCredits,
    reportsPerMonth: plan.usage.exports,
  };
}

/**
 * Returns true if the given plan exceeds a usage limit.
 * Used for upgrade prompts.
 */
export function isOverPlanLimit(
  planId: string,
  usage: Partial<Record<"suppliers" | "plots" | "documents" | "members" | "aiCredits", number>>,
): { over: boolean; field: string | null } {
  const limits = getPlanUsageLimits(planId);
  for (const [field, value] of Object.entries(usage)) {
    const limit = limits[field as keyof typeof limits];
    if (limit !== null && value !== undefined && value > limit) {
      return { over: true, field };
    }
  }
  return { over: false, field: null };
}

/**
 * Returns the recommended upgrade path for a given plan.
 */
export function getUpgradePath(currentPlanId: string): PlanId | null {
  const rank = planRank(currentPlanId);
  const next = PLAN_IDS.find((id) => planRank(id) === rank + 1);
  return next ?? null;
}

// ─── AI Extraction Add-On Packages (10.4) ──────────────────────────────────

export type AiAddonPackage = {
  id: string;
  name: string;
  credits: number;
  priceMonthly: number;
  stripePriceId: string;
};

export const AI_ADDON_PACKAGES: AiAddonPackage[] = [
  {
    id: "ai_boost_500",
    name: "AI Boost 500",
    credits: 500,
    priceMonthly: 29,
    stripePriceId: "STRIPE_PRICE_AI_BOOST_500",
  },
  {
    id: "ai_boost_2000",
    name: "AI Boost 2,000",
    credits: 2000,
    priceMonthly: 99,
    stripePriceId: "STRIPE_PRICE_AI_BOOST_2000",
  },
  {
    id: "ai_boost_10000",
    name: "AI Boost 10,000",
    credits: 10000,
    priceMonthly: 399,
    stripePriceId: "STRIPE_PRICE_AI_BOOST_10000",
  },
];

export function getAiAddonPackage(id: string): AiAddonPackage | undefined {
  return AI_ADDON_PACKAGES.find((p) => p.id === id);
}

// ─── AI Overage Billing (10.3) ──────────────────────────────────────────────

/** Price per credit when plan limit is exceeded (Stripe metered billing) */
export const AI_OVERAGE_PRICE_PER_CREDIT = 0.01; // $0.01 per credit

/** Stripe metered billing price ID for AI overages */
export const STRIPE_PRICE_AI_OVERAGE = process.env.STRIPE_PRICE_AI_OVERAGE ?? "";

/**
 * Calculate the estimated overage cost for a workspace.
 * Returns the cost in USD cents.
 */
export function calculateAiOverageCost(
  planId: string,
  creditsUsed: number,
): { overageCredits: number; costCents: number } {
  const limits = getPlanUsageLimits(planId);
  const planLimit = limits.aiCredits;
  if (planLimit === null) return { overageCredits: 0, costCents: 0 };
  const overageCredits = Math.max(0, creditsUsed - planLimit);
  const costCents = Math.round(overageCredits * AI_OVERAGE_PRICE_PER_CREDIT * 100);
  return { overageCredits, costCents };
}

