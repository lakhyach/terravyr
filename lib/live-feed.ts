import { cache } from "react";
import { getPrisma } from "@/lib/db";
import { getEntitlementState } from "@/lib/entitlements";

export type TradeFeedEvent = {
  id: string;
  type: "supplier" | "evidence" | "review" | "audit" | "export" | "portal" | "ai";
  actor: string;
  message: string;
  detail: string;
  timestamp: string;
  tone: "info" | "success" | "warning";
};

export type TradeFeedSnapshot = {
  events: TradeFeedEvent[];
  aiQueue: {
    running: number;
    completed: number;
    failed: number;
  };
  compliance: {
    overdueSuppliers: number;
    missingEvidence: number;
    expiringReviews: number;
  };
  revenue: {
    plan: string;
    planName: string;
    subscriptionStatus: string;
    usagePct: number;
    projectedUpgrade: string;
  };
};

function metadataTarget(metadata: unknown) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return "";
  return String((metadata as Record<string, unknown>).target ?? "");
}

function reportEvidenceCount(payload: unknown) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return 0;
  const value = (payload as Record<string, unknown>).evidenceCount;
  return typeof value === "number" ? value : 0;
}

export const getLiveFeedSnapshot = cache(async function getLiveFeedSnapshot(
  workspaceId: string,
): Promise<TradeFeedSnapshot> {
  const prisma = getPrisma();
  const now = new Date();
  const sevenDays = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [
    suppliers,
    recentAudits,
    reports,
    portalRequests,
    reviewPackets,
    aiJobs,
    entitlements,
  ] = await Promise.all([
    prisma.supplier.findMany({
      where: { workspaceId },
      orderBy: { updatedAt: "desc" },
      take: 50,
    }),
    prisma.auditLog.findMany({
      where: { workspaceId, createdAt: { gte: sevenDays } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.report.findMany({
      where: { workspaceId },
      include: { exports: true },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
    prisma.supplierPortalRequest.findMany({
      where: {
        workspaceId,
        OR: [{ status: "pending" }, { expiresAt: { lt: now } }],
      },
      take: 50,
    }),
    prisma.reviewPacket.findMany({
      where: {
        workspaceId,
        expiresAt: { gt: now, lt: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000) },
      },
      take: 50,
    }),
    prisma.aiJob.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    getEntitlementState(workspaceId),
  ]);

  const events: TradeFeedEvent[] = [];

  for (const audit of recentAudits) {
    const action = audit.action;
    const target = metadataTarget(audit.metadata);

    if (action.startsWith("ai.extraction") || action.startsWith("ai.job")) {
      events.push({
        id: `ai-${audit.id}`,
        type: "ai",
        actor: audit.userId ? "AI worker" : "System",
        message: `AI extraction completed${target ? ` · ${target.slice(0, 40)}` : ""}`,
        detail: target || audit.entity,
        timestamp: audit.createdAt.toISOString(),
        tone: "success",
      });
    } else if (action.startsWith("review_packet")) {
      events.push({
        id: `review-${audit.id}`,
        type: "review",
        actor: audit.userId ? "Reviewer" : "Recipient",
        message: action.replace("review_packet.", "").replaceAll("_", " "),
        detail: target || audit.entity,
        timestamp: audit.createdAt.toISOString(),
        tone: action.includes("rejected") ? "warning" : "info",
      });
    } else if (action.startsWith("supplier_portal")) {
      events.push({
        id: `portal-${audit.id}`,
        type: "portal",
        actor: "Supplier portal",
        message: action.replace("supplier_portal.", "").replaceAll("_", " "),
        detail: target || audit.entity,
        timestamp: audit.createdAt.toISOString(),
        tone: action.includes("responded") ? "success" : "info",
      });
    } else if (action.startsWith("supplier")) {
      events.push({
        id: `supplier-${audit.id}`,
        type: "supplier",
        actor: audit.userId ? "Operator" : "Supplier portal",
        message: action.replace("supplier.", "").replaceAll("_", " "),
        detail: target || audit.entity,
        timestamp: audit.createdAt.toISOString(),
        tone: "info",
      });
    } else if (action.startsWith("evidence")) {
      events.push({
        id: `evidence-${audit.id}`,
        type: "evidence",
        actor: "Evidence pipeline",
        message: action.replace("evidence.", "").replaceAll("_", " "),
        detail: target || audit.entity,
        timestamp: audit.createdAt.toISOString(),
        tone: "info",
      });
    } else if (action.startsWith("compliance") || action.startsWith("audit_pack")) {
      events.push({
        id: `audit-${audit.id}`,
        type: "audit",
        actor: "Compliance engine",
        message: action.replaceAll(".", " · ").replaceAll("_", " "),
        detail: target || audit.entity,
        timestamp: audit.createdAt.toISOString(),
        tone: "info",
      });
    } else if (action.includes("subscription") || action.includes("billing")) {
      events.push({
        id: `sub-${audit.id}`,
        type: "export",
        actor: "Billing",
        message: action.replaceAll(".", " · ").replaceAll("_", " "),
        detail: target || audit.entity,
        timestamp: audit.createdAt.toISOString(),
        tone: "success",
      });
    }
  }

  for (const report of reports) {
    events.push({
      id: `report-${report.id}`,
      type: "audit",
      actor: "Audit pack engine",
      message: `${report.title} · ${report.status}`,
      detail: `${reportEvidenceCount(report.payload)} evidence · ${report.exports.length} exports`,
      timestamp: report.createdAt.toISOString(),
      tone: report.exports.length ? "success" : "info",
    });
  }

  events.sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));

  const runningStates = new Set(["pending", "processing", "running", "queued"]);
  const aiRunning = aiJobs.filter((job) => runningStates.has(job.status)).length;
  const aiCompleted = aiJobs.filter((job) => job.status === "completed").length;
  const aiFailed = aiJobs.filter((job) => job.status === "failed").length;
  const overdueSuppliers = portalRequests.filter(
    (request) => request.status !== "submitted" && request.expiresAt < now,
  ).length;
  const missingEvidence = suppliers.filter((supplier) => supplier.evidencePct < 30).length;
  const expiringReviews = reviewPackets.length;

  const topUsage = Math.max(
    entitlements.usage.suppliers,
    entitlements.usage.plots,
    entitlements.usage.documents,
    entitlements.usage.apiCallsMonthly,
    entitlements.usage.aiCreditsMonthly,
  );
  const topLimit = Math.max(
    entitlements.limits.suppliers,
    entitlements.limits.plots,
    entitlements.limits.documents,
    entitlements.limits.apiCallsMonthly,
    entitlements.limits.aiCreditsMonthly,
    1,
  );
  const usagePct = Math.round((topUsage / topLimit) * 100);
  const projectedUpgrade =
    entitlements.planId === "trial"
      ? "Upgrade recommended to retain evidence."
      : usagePct > 80
        ? "Upgrade recommended to avoid usage caps."
        : usagePct > 50
          ? "Plan comfortable · monitor AI credits."
          : "Plan healthy with headroom.";

  return {
    events: events.slice(0, 50),
    aiQueue: { running: aiRunning, completed: aiCompleted, failed: aiFailed },
    compliance: { overdueSuppliers, missingEvidence, expiringReviews },
    revenue: {
      plan: entitlements.planId,
      planName: entitlements.planName,
      subscriptionStatus: entitlements.subscriptionStatus,
      usagePct,
      projectedUpgrade,
    },
  };
});
