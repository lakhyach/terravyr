import { cache } from "react";
import { getPrisma } from "@/lib/db";

export type OperationalPulseSnapshot = {
  evidenceAgeDays: { p50: number; p90: number; oldestDays: number };
  auditPackAgeDays: { p50: number; oldestDays: number };
  overduePortalRequests: number;
  pendingReviewPackets: number;
  recentAiJobs: Array<{ id: string; type: string; model: string; confidence: number; createdAt: string }>;
  complianceAlerts: Array<{ id: string; title: string; severity: "warning" | "critical"; detail: string }>;
  bottlenecks: Array<{ label: string; value: string; tone: "warning" | "critical" | "ok" }>;
};

function ageDays(date: Date, now: Date) {
  return (now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24);
}

function median(values: number[]) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function percentile(values: number[], p: number) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

export const getOperationalPulse = cache(async function getOperationalPulse(workspaceId: string): Promise<OperationalPulseSnapshot> {
  const prisma = getPrisma();
  const now = new Date();

  const [documents, reports, portals, reviewPackets, aiJobs, suppliers] = await Promise.all([
    prisma.evidenceDocument.findMany({
      where: { workspaceId },
      select: { createdAt: true, status: true },
    }),
    prisma.report.findMany({
      where: { workspaceId },
      select: { createdAt: true, status: true },
    }),
    prisma.supplierPortalRequest.findMany({
      where: { workspaceId },
      select: { status: true, expiresAt: true, respondedAt: true },
    }),
    prisma.reviewPacket.findMany({
      where: { workspaceId, status: "active" },
      select: { reviewStatus: true, expiresAt: true },
    }),
    prisma.aiJob.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: { id: true, type: true, modelRoute: true, confidence: true, createdAt: true },
    }),
    prisma.supplier.findMany({
      where: { workspaceId },
      select: { evidencePct: true, risk: true, updatedAt: true },
    }),
  ]);

  const evidenceAges = documents.map((d) => Math.max(0, ageDays(d.createdAt, now)));
  const auditAges = reports.map((r) => Math.max(0, ageDays(r.createdAt, now)));

  const evidenceAgeDays = {
    p50: median(evidenceAges),
    p90: percentile(evidenceAges, 90),
    oldestDays: evidenceAges.length ? Math.max(...evidenceAges) : 0,
  };
  const auditPackAgeDays = {
    p50: median(auditAges),
    oldestDays: auditAges.length ? Math.max(...auditAges) : 0,
  };

  const overduePortalRequests = portals.filter(
    (p) => p.status !== "submitted" && p.expiresAt.getTime() < now.getTime(),
  ).length;
  const pendingReviewPackets = reviewPackets.filter(
    (p) => p.reviewStatus !== "submitted" && p.expiresAt.getTime() >= now.getTime(),
  ).length;

  const bottlenecks: OperationalPulseSnapshot["bottlenecks"] = [];
  if (overduePortalRequests > 0) {
    bottlenecks.push({
      label: "Overdue portal requests",
      value: overduePortalRequests.toLocaleString(),
      tone: "critical",
    });
  }
  const highRisk = suppliers.filter((s) => s.risk.toLowerCase().includes("high")).length;
  if (highRisk > 0) {
    bottlenecks.push({ label: "High-risk suppliers", value: highRisk.toLocaleString(), tone: "warning" });
  }
  const lowEvidence = suppliers.filter((s) => s.evidencePct < 30).length;
  if (lowEvidence > 0) {
    bottlenecks.push({
      label: "Suppliers below 30% evidence",
      value: lowEvidence.toLocaleString(),
      tone: "warning",
    });
  }
  const needsReview = documents.filter((d) => d.status === "NEEDS_REVIEW").length;
  if (needsReview > 0) {
    bottlenecks.push({
      label: "Documents awaiting review",
      value: needsReview.toLocaleString(),
      tone: "warning",
    });
  }
  if (auditAges.length && auditAges[0] && auditAges[0] > 30) {
    bottlenecks.push({
      label: "Audit packs older than 30d",
      value: auditAges.filter((a) => a > 30).length.toLocaleString(),
      tone: "warning",
    });
  }
  if (!bottlenecks.length) {
    bottlenecks.push({ label: "No active bottlenecks", value: "0", tone: "ok" });
  }

  const complianceAlerts: OperationalPulseSnapshot["complianceAlerts"] = [];
  if (overduePortalRequests > 0) {
    complianceAlerts.push({
      id: "overdue-portal",
      title: `${overduePortalRequests} supplier${overduePortalRequests === 1 ? "" : "s"} past their evidence deadline`,
      severity: "critical",
      detail: "Resend secure portal links from the Suppliers page.",
    });
  }
  if (highRisk > 0) {
    complianceAlerts.push({
      id: "high-risk",
      title: `${highRisk} high-risk supplier${highRisk === 1 ? "" : "s"} require plot re-validation`,
      severity: "warning",
      detail: "Open the Plots page to triage deforestation flags.",
    });
  }
  if (needsReview > 0) {
    complianceAlerts.push({
      id: "needs-review",
      title: `${needsReview} evidence document${needsReview === 1 ? "" : "s"} flagged for review`,
      severity: "warning",
      detail: "Open the Evidence page to confirm extraction confidence.",
    });
  }

  return {
    evidenceAgeDays,
    auditPackAgeDays,
    overduePortalRequests,
    pendingReviewPackets,
    recentAiJobs: aiJobs.map((j) => ({
      id: j.id,
      type: j.type,
      model: j.modelRoute,
      confidence: j.confidence ?? 0,
      createdAt: j.createdAt.toISOString(),
    })),
    complianceAlerts,
    bottlenecks,
  };
});
