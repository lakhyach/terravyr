import type { Prisma } from "@prisma/client";
import { pricingPlans } from "@/lib/brand";
import { getPrisma, withDatabaseRetry } from "@/lib/db";

export type EntitlementPlanId = "trial" | "starter" | "growth" | "scale";

export type EntitlementLimits = {
  seats: number;
  suppliers: number;
  plots: number;
  documents: number;
  storageGb: number;
  storageMb: number;
  exportsMonthly: number;
  aiCreditsMonthly: number;
  aiJobsMonthly: number;
  apiTokens: number;
  webhooks: number;
  uploadFilesPerRequest: number;
  uploadFileMb: number;
  apiCallsMonthly: number;
  semanticSearch: boolean;
  developerApi: boolean;
  webhookEvents: boolean;
  evidenceExports: boolean;
};

export type EntitlementUsage = {
  members: number;
  pendingInvites: number;
  suppliers: number;
  plots: number;
  documents: number;
  aiCreditsMonthly: number;
  aiJobsMonthly: number;
  exportsMonthly: number;
  storageMb: number;
  apiCallsMonthly: number;
  apiTokens: number;
  webhooks: number;
};

export type EntitlementState = {
  planId: EntitlementPlanId;
  planName: string;
  subscriptionStatus: string;
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: string | null;
  periodStart: string;
  limits: EntitlementLimits;
  usage: EntitlementUsage;
  subscriptionUsable: boolean;
};

type FeatureCheck =
  | "member"
  | "supplier"
  | "plot"
  | "document"
  | "storage_mb"
  | "upload_files"
  | "upload_file_size_mb"
  | "ai_credit"
  | "ai_job"
  | "semantic_search"
  | "export"
  | "api_token"
  | "webhook"
  | "api_call";

export class EntitlementError extends Error {
  statusCode = 402;
  code = "plan_limit_reached";

  constructor(
    message: string,
    public details: {
      feature: FeatureCheck;
      plan: EntitlementPlanId;
      usage: number;
      limit: number | boolean;
      upgradeHint: string;
    },
  ) {
    super(message);
    this.name = "EntitlementError";
  }
}

const trialLimits: EntitlementLimits = {
  seats: 2,
  suppliers: 10,
  plots: 100,
  documents: 30,
  storageGb: 1,
  storageMb: 1024,
  exportsMonthly: 1,
  aiCreditsMonthly: 100,
  aiJobsMonthly: 10,
  apiTokens: 1,
  webhooks: 1,
  uploadFilesPerRequest: 3,
  uploadFileMb: 15,
  apiCallsMonthly: 1000,
  semanticSearch: true,
  developerApi: true,
  webhookEvents: true,
  evidenceExports: true,
};

export const planEntitlements: Record<EntitlementPlanId, EntitlementLimits> = {
  trial: trialLimits,
  starter: planLimits("starter", {
    exportsMonthly: 3,
    aiJobsMonthly: 100,
    uploadFilesPerRequest: 5,
    uploadFileMb: 25,
    apiCallsMonthly: 10_000,
    semanticSearch: true,
    developerApi: true,
    webhookEvents: true,
    evidenceExports: true,
  }),
  growth: planLimits("growth", {
    exportsMonthly: 25,
    aiJobsMonthly: 750,
    uploadFilesPerRequest: 10,
    uploadFileMb: 50,
    apiCallsMonthly: 100_000,
    semanticSearch: true,
    developerApi: true,
    webhookEvents: true,
    evidenceExports: true,
  }),
  scale: planLimits("scale", {
    exportsMonthly: 100,
    aiJobsMonthly: 5000,
    uploadFilesPerRequest: 20,
    uploadFileMb: 100,
    apiCallsMonthly: 1_000_000,
    semanticSearch: true,
    developerApi: true,
    webhookEvents: true,
    evidenceExports: true,
  }),
};

const usableSubscriptionStatuses = new Set([
  "active",
  "trialing",
  "paid",
  "authenticated",
  "confirmed",
  "complete",
]);

function planLimits(
  planId: Exclude<EntitlementPlanId, "trial">,
  overrides: Omit<
    EntitlementLimits,
    "seats" | "suppliers" | "plots" | "documents" | "storageGb" | "storageMb" | "aiCreditsMonthly" | "apiTokens" | "webhooks"
  >,
): EntitlementLimits {
  const plan = pricingPlans.find((item) => item.id === planId);
  const usage = plan?.usage;

  if (!usage) {
    throw new Error(`Missing usage packaging for ${planId}`);
  }

  return {
    seats: usage.seats,
    suppliers: usage.suppliers,
    plots: usage.plots,
    documents: usage.documents,
    storageGb: usage.storageGb,
    storageMb: usage.storageGb * 1024,
    aiCreditsMonthly: usage.aiCredits,
    apiTokens: usage.apiTokens,
    webhooks: usage.webhooks,
    ...overrides,
  };
}

function currentPeriodStart() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

function normalizePlan(plan: string | null | undefined): EntitlementPlanId {
  return plan === "starter" || plan === "growth" || plan === "scale" ? plan : "trial";
}

function isSubscriptionUsable(status: string | null | undefined, currentPeriodEnd: Date | null | undefined) {
  const normalized = String(status || "").toLowerCase();
  if (!usableSubscriptionStatuses.has(normalized)) return false;
  if (currentPeriodEnd && currentPeriodEnd.getTime() < Date.now()) return false;
  return true;
}

function planName(planId: EntitlementPlanId) {
  if (planId === "trial") return "Trial";
  return pricingPlans.find((plan) => plan.id === planId)?.name ?? planId;
}

function upgradeHint(planId: EntitlementPlanId) {
  if (planId === "trial") return "Upgrade to Starter or Growth to unlock more workspace capacity.";
  if (planId === "starter") return "Upgrade to Growth for larger supplier networks, AI volume, and exports.";
  if (planId === "growth") return "Upgrade to Scale for enterprise volume, API depth, and governance.";
  return "Contact Terravyr for enterprise volume expansion.";
}

function limitError(feature: FeatureCheck, state: EntitlementState, usage: number, limit: number | boolean) {
  return new EntitlementError("This workspace has reached its plan limit.", {
    feature,
    plan: state.planId,
    usage,
    limit,
    upgradeHint: upgradeHint(state.planId),
  });
}

export async function getEntitlementState(workspaceId: string): Promise<EntitlementState> {
  const prisma = getPrisma();
  const periodStart = currentPeriodStart();

  const {
    subscription,
    members,
    pendingInvites,
    suppliers,
    plots,
    documents,
    apiTokens,
    webhooks,
    usageEvents,
    aiJobsMonthly,
  } = await withDatabaseRetry(
    async () => {
      const now = new Date();
      const [
        subscription,
        members,
        pendingInvites,
        suppliers,
        plots,
        documents,
        apiTokens,
        webhooks,
        usageEvents,
        aiJobsMonthly,
      ] = await Promise.all([
        prisma.subscription.findUnique({ where: { workspaceId } }),
        prisma.membership.count({ where: { workspaceId } }),
        prisma.invite.count({
          where: {
            workspaceId,
            status: "pending",
            expiresAt: { gt: now },
          },
        }),
        prisma.supplier.count({ where: { workspaceId } }),
        prisma.plot.count({ where: { workspaceId } }),
        prisma.evidenceDocument.count({ where: { workspaceId } }),
        prisma.apiKey.count({ where: { workspaceId, revokedAt: null } }),
        prisma.webhookEndpoint.count({ where: { workspaceId } }),
        prisma.usageEvent.groupBy({
          by: ["category"],
          where: { workspaceId, createdAt: { gte: periodStart } },
          _sum: { units: true },
        }),
        prisma.aiJob.count({ where: { workspaceId, createdAt: { gte: periodStart } } }),
      ]);

      return {
        subscription,
        members,
        pendingInvites,
        suppliers,
        plots,
        documents,
        apiTokens,
        webhooks,
        usageEvents,
        aiJobsMonthly,
      };
    },
    { label: "entitlement-state" },
  );

  const subscriptionUsable = isSubscriptionUsable(subscription?.status, subscription?.currentPeriodEnd);
  const planId = subscriptionUsable ? normalizePlan(subscription?.plan) : "trial";
  const byCategory = usageEvents.reduce<Record<string, number>>((acc, event) => {
    acc[event.category] = event._sum.units ?? 0;
    return acc;
  }, {});
  const storageMb = byCategory.storage_mb ?? Math.round((byCategory.storage_gb ?? 0) * 1024);

  return {
    planId,
    planName: planName(planId),
    subscriptionStatus: subscription?.status ?? "trialing",
    cancelAtPeriodEnd: subscription?.cancelAtPeriodEnd ?? false,
    currentPeriodEnd: subscription?.currentPeriodEnd?.toISOString() ?? null,
    periodStart: periodStart.toISOString(),
    limits: planEntitlements[planId],
    subscriptionUsable,
    usage: {
      members,
      pendingInvites,
      suppliers,
      plots,
      documents,
      aiCreditsMonthly: byCategory.ai_credit ?? 0,
      aiJobsMonthly,
      exportsMonthly: byCategory.export ?? 0,
      storageMb,
      apiCallsMonthly: byCategory.api_call ?? 0,
      apiTokens,
      webhooks,
    },
  };
}

export async function assertEntitlement(
  workspaceId: string,
  feature: FeatureCheck,
  increment = 1,
) {
  const state = await getEntitlementState(workspaceId);
  assertEntitlementState(state, feature, increment);
  return state;
}

export async function assertEntitlements(
  workspaceId: string,
  checks: Array<{ feature: FeatureCheck; increment?: number }>,
) {
  const state = await getEntitlementState(workspaceId);
  for (const check of checks) {
    assertEntitlementState(state, check.feature, check.increment ?? 1);
  }
  return state;
}

function assertEntitlementState(
  state: EntitlementState,
  feature: FeatureCheck,
  increment = 1,
) {
  const limits = state.limits;
  const usage = state.usage;

  if (feature === "member" && usage.members + usage.pendingInvites + increment > limits.seats) {
    throw limitError(feature, state, usage.members + usage.pendingInvites, limits.seats);
  }

  if (feature === "supplier" && usage.suppliers + increment > limits.suppliers) {
    throw limitError(feature, state, usage.suppliers, limits.suppliers);
  }

  if (feature === "plot" && usage.plots + increment > limits.plots) {
    throw limitError(feature, state, usage.plots, limits.plots);
  }

  if (feature === "document" && usage.documents + increment > limits.documents) {
    throw limitError(feature, state, usage.documents, limits.documents);
  }

  if (feature === "upload_files" && increment > limits.uploadFilesPerRequest) {
    throw limitError(feature, state, increment, limits.uploadFilesPerRequest);
  }

  if (feature === "upload_file_size_mb" && increment > limits.uploadFileMb) {
    throw limitError(feature, state, increment, limits.uploadFileMb);
  }

  if (feature === "storage_mb" && usage.storageMb + increment > limits.storageMb) {
    throw limitError(feature, state, usage.storageMb, limits.storageMb);
  }

  if (feature === "ai_credit" && usage.aiCreditsMonthly + increment > limits.aiCreditsMonthly) {
    throw limitError(feature, state, usage.aiCreditsMonthly, limits.aiCreditsMonthly);
  }

  if (feature === "ai_job" && usage.aiJobsMonthly + increment > limits.aiJobsMonthly) {
    throw limitError(feature, state, usage.aiJobsMonthly, limits.aiJobsMonthly);
  }

  if (feature === "semantic_search" && !limits.semanticSearch) {
    throw limitError(feature, state, 0, false);
  }

  if (feature === "export") {
    if (!limits.evidenceExports) throw limitError(feature, state, 0, false);
    if (usage.exportsMonthly + increment > limits.exportsMonthly) {
      throw limitError(feature, state, usage.exportsMonthly, limits.exportsMonthly);
    }
  }

  if (feature === "api_token") {
    if (!limits.developerApi) throw limitError(feature, state, 0, false);
    if (usage.apiTokens + increment > limits.apiTokens) {
      throw limitError(feature, state, usage.apiTokens, limits.apiTokens);
    }
  }

  if (feature === "webhook") {
    if (!limits.webhookEvents) throw limitError(feature, state, 0, false);
    if (usage.webhooks + increment > limits.webhooks) {
      throw limitError(feature, state, usage.webhooks, limits.webhooks);
    }
  }

  if (feature === "api_call" && usage.apiCallsMonthly + increment > limits.apiCallsMonthly) {
    throw limitError(feature, state, usage.apiCallsMonthly, limits.apiCallsMonthly);
  }

  return state;
}

export async function meterUsage(
  workspaceId: string,
  category: "ai_credit" | "storage_mb" | "api_call" | "export",
  units: number,
  metadata: Record<string, unknown> = {},
) {
  if (units <= 0) return null;
  const prisma = getPrisma();
  return prisma.usageEvent.create({
    data: {
      workspaceId,
      category,
      units,
      metadata: metadata as Prisma.InputJsonValue,
    },
  });
}

export function entitlementErrorPayload(error: EntitlementError) {
  return {
    code: error.code,
    feature: error.details.feature,
    plan: error.details.plan,
    usage: error.details.usage,
    limit: error.details.limit,
    upgradeHint: error.details.upgradeHint,
  };
}
