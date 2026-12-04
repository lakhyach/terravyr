/**
 * AI Workflow Assistant — Next Best Action engine.
 *
 * Generates a prioritized, impact-quantified list of the most valuable actions a
 * workspace can take to advance EUDR readiness. Every action is derived from REAL
 * workspace data (suppliers, plots, evidence, reports) and real risk assessment —
 * no fabricated metrics. The estimated readiness gain for evidence/plot/report
 * actions is a deterministic projection computed from the SAME
 * `calculateWorkspaceReadiness` formula the rest of the app uses, by simulating
 * the action's effect on the formula inputs.
 *
 * This is the engine behind the dashboard "Next Best Actions" panel and satisfies
 * the AI_FEATURE_ROADMAP §6 (Workflow Assistant) gap.
 */

import { calculateWorkspaceReadiness, type WorkspaceData } from "@/lib/workspace-data";

export type ActionImpact = "high" | "medium" | "low";
export type ActionCategory = "evidence" | "plots" | "suppliers" | "risk" | "dds" | "reports" | "team";

export type NextBestAction = {
  id: string;
  priority: number; // 0 = highest
  title: string;
  description: string;
  cta: string;
  href: string;
  impact: ActionImpact;
  /** Projected workspace-readiness gain in percentage points (formula-based, may be 0 when not modellable). */
  estimatedReadinessGain: number;
  category: ActionCategory;
  affectedCount: number;
};

export type WorkflowAlertInput = {
  type: string;
  severity: string;
  title: string;
  entityId?: string | null;
};

export type NextBestActionsInput = {
  data: WorkspaceData;
  highRiskSupplierCount: number;
  /** Suppliers that pass DDS readiness but have no DDS record yet. */
  ddsReadyWithoutRecord?: number;
  /** Expiring/expired evidence counts from the lifecycle engine. */
  expiringEvidence?: number;
  expiredEvidence?: number;
  /** Open workspace alerts (evidence expiry, deforestation, etc.). */
  alerts?: WorkflowAlertInput[];
};

function impactFromGain(gain: number): ActionImpact {
  if (gain >= 8) return "high";
  if (gain >= 3) return "medium";
  return "low";
}

/**
 * Project the readiness gain of moving `coverageDelta` more suppliers into
 * "covered" for one of the readiness formula inputs (documents or plots), holding
 * everything else constant. Returns whole percentage points (>= 0).
 */
function projectReadinessGain(
  base: { supplierAverage: number; supplierCount: number; plotCount: number; documentCount: number; reportCount: number },
  change: Partial<{ plotCount: number; documentCount: number; reportCount: number; supplierAverage: number }>,
): number {
  const before = calculateWorkspaceReadiness(base);
  const after = calculateWorkspaceReadiness({ ...base, ...change });
  return Math.max(0, after - before);
}

export function generateNextBestActions(input: NextBestActionsInput): NextBestAction[] {
  const { data, highRiskSupplierCount } = input;
  const { metrics } = data;
  const supplierCount = metrics.supplierCount;

  const actions: NextBestAction[] = [];

  // Empty workspace → single onboarding action.
  if (supplierCount === 0) {
    return [
      {
        id: "onboard-first-supplier",
        priority: 0,
        title: "Add your first supplier",
        description: "Create a supplier record to begin building your EUDR evidence graph.",
        cta: "Add supplier",
        href: "/suppliers",
        impact: "high",
        estimatedReadinessGain: 0,
        category: "suppliers",
        affectedCount: 0,
      },
    ];
  }

  const base = {
    supplierAverage: metrics.evidenceAverage,
    supplierCount,
    plotCount: metrics.plotCount,
    documentCount: metrics.documentCount,
    reportCount: metrics.auditPackCount,
  };

  // Real counts from the (bounded) record lists.
  const suppliersWithoutEvidence = data.suppliers.filter((s) => s.evidence < 5).length;
  const suppliersWithoutPlots = data.suppliers.filter((s) => s.plots === 0).length;
  const pendingReview = data.documents.filter(
    (d) => d.status === "Needs review" || d.status === "Uploaded",
  ).length;

  // P0 — suppliers with no evidence at all (largest compliance gap).
  if (suppliersWithoutEvidence > 0) {
    // Project bringing those suppliers to a baseline of 1 document each.
    const gain = projectReadinessGain(base, {
      documentCount: base.documentCount + suppliersWithoutEvidence,
    });
    actions.push({
      id: "collect-missing-evidence",
      priority: 0,
      title: `${suppliersWithoutEvidence} supplier${suppliersWithoutEvidence > 1 ? "s have" : " has"} no evidence`,
      description: "Send supplier portal invitations to collect certifications, land titles, and declarations.",
      cta: "Invite to portal",
      href: "/suppliers",
      impact: impactFromGain(gain),
      estimatedReadinessGain: gain,
      category: "evidence",
      affectedCount: suppliersWithoutEvidence,
    });
  }

  // P0 — suppliers with no mapped plots (EUDR requires geolocation).
  if (suppliersWithoutPlots > 0) {
    const gain = projectReadinessGain(base, {
      plotCount: base.plotCount + suppliersWithoutPlots,
    });
    actions.push({
      id: "map-missing-plots",
      priority: suppliersWithoutEvidence > 0 ? 1 : 0,
      title: `Map plots for ${suppliersWithoutPlots} supplier${suppliersWithoutPlots > 1 ? "s" : ""}`,
      description: "EUDR requires GPS coordinates or polygon boundaries for every production area.",
      cta: "Add plots",
      href: "/plots",
      impact: impactFromGain(gain),
      estimatedReadinessGain: gain,
      category: "plots",
      affectedCount: suppliersWithoutPlots,
    });
  }

  // P1 — high-risk suppliers needing remediation.
  if (highRiskSupplierCount > 0) {
    actions.push({
      id: "remediate-high-risk",
      priority: 2,
      title: `Remediate ${highRiskSupplierCount} high-risk supplier${highRiskSupplierCount > 1 ? "s" : ""}`,
      description: "High-risk suppliers represent EUDR exposure. Review risk factors and collect mitigating evidence.",
      cta: "Open risk intelligence",
      href: "/risk",
      impact: highRiskSupplierCount >= 3 ? "high" : "medium",
      estimatedReadinessGain: 0,
      category: "risk",
      affectedCount: highRiskSupplierCount,
    });
  }

  // P1 — expired/expiring evidence (compliance can silently degrade).
  const expired = input.expiredEvidence ?? 0;
  const expiring = input.expiringEvidence ?? 0;
  if (expired > 0 || expiring > 0) {
    const total = expired + expiring;
    actions.push({
      id: "renew-evidence",
      priority: expired > 0 ? 1 : 3,
      title: expired > 0
        ? `${expired} evidence document${expired > 1 ? "s have" : " has"} expired`
        : `${expiring} document${expiring > 1 ? "s" : ""} expiring within 30 days`,
      description: "Renew expiring certifications and declarations to keep your readiness score accurate.",
      cta: "Review evidence",
      href: "/evidence?filter=expiring",
      impact: expired > 0 ? "high" : "medium",
      estimatedReadinessGain: 0,
      category: "evidence",
      affectedCount: total,
    });
  }

  // P2 — DDS-ready suppliers without a generated DDS.
  const ddsReady = input.ddsReadyWithoutRecord ?? 0;
  if (ddsReady > 0) {
    actions.push({
      id: "generate-dds",
      priority: 4,
      title: `${ddsReady} supplier${ddsReady > 1 ? "s are" : " is"} ready for DDS`,
      description: "Generate Due Diligence Statements for suppliers that meet the readiness threshold.",
      cta: "Generate DDS",
      href: "/dds/review",
      impact: "medium",
      estimatedReadinessGain: 0,
      category: "dds",
      affectedCount: ddsReady,
    });
  }

  // P2 — documents pending AI-extraction review.
  if (pendingReview > 0) {
    actions.push({
      id: "review-extractions",
      priority: 5,
      title: `${pendingReview} document${pendingReview > 1 ? "s need" : " needs"} review`,
      description: "Validate AI-extracted evidence to move documents from pending to validated.",
      cta: "Review documents",
      href: "/evidence?filter=needs_review",
      impact: pendingReview >= 5 ? "medium" : "low",
      estimatedReadinessGain: 0,
      category: "evidence",
      affectedCount: pendingReview,
    });
  }

  // P3 — at-threshold workspace with no audit pack yet.
  if (metrics.workspaceReadiness >= 80 && base.reportCount === 0) {
    const gain = projectReadinessGain(base, { reportCount: 1 });
    actions.push({
      id: "generate-first-report",
      priority: 6,
      title: "Generate your first audit pack",
      description: "Your readiness meets the EUDR threshold — produce a buyer/auditor-ready report.",
      cta: "Generate report",
      href: "/reports",
      impact: impactFromGain(gain),
      estimatedReadinessGain: gain,
      category: "reports",
      affectedCount: 0,
    });
  }

  // Deforestation / other critical alerts surface at the very top.
  const deforestationAlerts = (input.alerts ?? []).filter(
    (a) => a.severity === "critical" && /deforest|gfw/i.test(a.type + a.title),
  ).length;
  if (deforestationAlerts > 0) {
    actions.unshift({
      id: "resolve-deforestation-alerts",
      priority: -1,
      title: `${deforestationAlerts} active deforestation alert${deforestationAlerts > 1 ? "s" : ""}`,
      description: "Global Forest Watch flagged potential deforestation on mapped plots. Investigate immediately.",
      cta: "Open map",
      href: "/plots/map",
      impact: "high",
      estimatedReadinessGain: 0,
      category: "risk",
      affectedCount: deforestationAlerts,
    });
  }

  return actions
    .sort((a, b) => a.priority - b.priority || b.estimatedReadinessGain - a.estimatedReadinessGain)
    .slice(0, 6);
}
