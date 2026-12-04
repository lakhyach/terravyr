/**
 * AI Risk Analyst — predictive compliance risk scoring
 *
 * Generates probabilistic risk scores for suppliers, plots, and the workspace.
 * Goes beyond static strings ("High/Low") to provide scored predictions with
 * factor-level explanations and compliance deadline projections.
 */

import { REGION_RISK, COMMODITY_RISK, riskTierFromScore } from "@/lib/gfw-api";
import type { WorkspaceData } from "@/lib/workspace-data";
import type { ChainNode } from "@/components/saas/SupplyChainGraph";

export type RiskFactor = {
  name: string;
  contribution: number; // Points contributed (0-100 scale)
  description: string;
};

export type SupplierRiskAssessment = {
  supplierId: string;
  supplierName: string;
  score: number;         // 0-100 (higher = more risk)
  tier: string;          // "Minimal" | "Low" | "Medium" | "High" | "Critical"
  factors: RiskFactor[];
  recommendation: string;
  estimatedReadyDate: string | null;
};

export type WorkspaceRiskAssessment = {
  overallScore: number;
  overallTier: string;
  supplierAssessments: SupplierRiskAssessment[];
  topRisks: RiskFactor[];
  failurePrediction: {
    willMeetDeadline: boolean;
    projectedReadiness: number;
    daysRemaining: number;
    weeksNeeded: number | null;
    weeklyImprovementRate: number;
  };
  criticalPathSuppliers: Array<{ id: string; name: string; score: number; tier: string }>;
  generatedAt: string;
};

const EUDR_DEADLINE = new Date("2026-12-30T00:00:00Z");
const TARGET_READINESS = 95;

/**
 * Assess risk for a single supplier.
 */
export function assessSupplierRisk(supplier: {
  id: string;
  name: string;
  country: string;
  commodity: string;
  evidence: number; // 0-100%
  plots: number;
  risk: string;
  status: string;
}, extraContext?: {
  avgDocumentAgeDays?: number;
  gfwAlertCount?: number;
  portalOverdue?: boolean;
  documentCount?: number;
}): SupplierRiskAssessment {
  const { country, commodity, evidence, plots } = supplier;
  const {
    avgDocumentAgeDays = 0,
    gfwAlertCount = 0,
    portalOverdue = false,
    documentCount = 0,
  } = extraContext ?? {};

  const factors: RiskFactor[] = [];

  // 1. Evidence coverage gap (0–25 pts)
  const evidenceGap = ((100 - evidence) / 100) * 25;
  factors.push({
    name: "Evidence coverage",
    contribution: Math.round(evidenceGap),
    description: `${evidence}% evidence coverage — ${100 - evidence}% gap from full compliance`,
  });

  // 2. Region risk (0–20 pts)
  const regionRiskRaw = REGION_RISK[country] ?? 0.4;
  const regionRisk = regionRiskRaw * 20;
  factors.push({
    name: "Sourcing region",
    contribution: Math.round(regionRisk),
    description: `${country} has ${Math.round(regionRiskRaw * 100)}% deforestation pressure index`,
  });

  // 3. Commodity risk (0–15 pts)
  const commodityRiskRaw = COMMODITY_RISK[commodity] ?? 0.5;
  const commodityRisk = commodityRiskRaw * 15;
  factors.push({
    name: "Commodity type",
    contribution: Math.round(commodityRisk),
    description: `${commodity} is a ${Math.round(commodityRiskRaw * 100)}% EUDR-risk commodity`,
  });

  // 4. No plots mapped (0 or 15 pts)
  if (plots === 0) {
    factors.push({
      name: "Plot geolocation",
      contribution: 15,
      description: "No production plots mapped — EUDR requires geolocation data",
    });
  }

  // 5. GFW deforestation alerts (0–20 pts)
  const alertPenalty = Math.min(20, gfwAlertCount * 10);
  if (gfwAlertCount > 0) {
    factors.push({
      name: "GFW deforestation alerts",
      contribution: alertPenalty,
      description: `${gfwAlertCount} active deforestation alert(s) detected via Global Forest Watch`,
    });
  }

  // 6. Document age (0–10 pts)
  const ageGap = avgDocumentAgeDays > 365 ? Math.min(10, Math.round((avgDocumentAgeDays - 365) / 100)) : 0;
  if (ageGap > 0) {
    factors.push({
      name: "Evidence age",
      contribution: ageGap,
      description: `Evidence documents average ${Math.round(avgDocumentAgeDays / 30)} months old`,
    });
  }

  // 7. Portal overdue (0 or 8 pts)
  if (portalOverdue) {
    factors.push({
      name: "Portal overdue",
      contribution: 8,
      description: "Supplier portal request is overdue with no response",
    });
  }

  // 8. No documents at all (0 or 5 pts)
  if (documentCount === 0 && evidence < 5) {
    factors.push({
      name: "No documents uploaded",
      contribution: 5,
      description: "No evidence documents have been uploaded for this supplier",
    });
  }

  const score = Math.min(100, Math.round(
    factors.reduce((sum, f) => sum + f.contribution, 0)
  ));

  const tier = riskTierFromScore(score);

  let recommendation = "";
  if (score >= 70) {
    recommendation = `Urgent: ${supplier.name} is at high risk. Upload missing evidence documents and map production plots immediately.`;
  } else if (score >= 50) {
    recommendation = `${supplier.name} needs attention. Evidence coverage is below threshold — prioritise document upload and portal follow-up.`;
  } else if (score >= 30) {
    recommendation = `${supplier.name} is on track but has gaps. Complete remaining evidence and verify plot boundaries.`;
  } else {
    recommendation = `${supplier.name} has good compliance progress. Review document expiry dates to maintain status.`;
  }

  // Estimate ready date: assume 5% improvement per week at current pace
  const weeklyImprovement = 5;
  const weeksNeeded = evidence < 85 ? Math.ceil((85 - evidence) / weeklyImprovement) : 0;
  const estimatedReadyDate = weeksNeeded > 0
    ? new Date(Date.now() + weeksNeeded * 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    : null;

  return {
    supplierId: supplier.id,
    supplierName: supplier.name,
    score,
    tier,
    factors: factors.sort((a, b) => b.contribution - a.contribution),
    recommendation,
    estimatedReadyDate,
  };
}

/**
 * Run workspace-level risk analysis.
 * Produces scored assessments for all suppliers and a workspace-level prediction.
 */
export function analyseWorkspaceRisk(data: WorkspaceData): WorkspaceRiskAssessment {
  const daysRemaining = Math.max(0, Math.ceil(
    (EUDR_DEADLINE.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  ));

  const supplierAssessments = data.suppliers.map((s) =>
    assessSupplierRisk({
      id: s.id,
      name: s.name,
      country: s.country,
      commodity: s.commodity,
      evidence: s.evidence,
      plots: s.plots,
      risk: s.risk,
      status: s.status,
    })
  );

  // Overall workspace risk: weighted average of supplier scores
  const overallScore = supplierAssessments.length > 0
    ? Math.round(supplierAssessments.reduce((sum, a) => sum + a.score, 0) / supplierAssessments.length)
    : 0;

  const overallTier = riskTierFromScore(overallScore);

  // Compliance deadline prediction
  const currentReadiness = data.metrics.workspaceReadiness;
  const weeklyImprovementRate = data.analytics?.readinessTrend?.["30d"]
    ? (() => {
        const trend = data.analytics.readinessTrend["30d"];
        if (trend.length < 2) return 1;
        const recent = trend.slice(-4);
        const improvement = (recent[recent.length - 1]?.supplierReadiness ?? 0) - (recent[0]?.supplierReadiness ?? 0);
        return Math.max(0.5, improvement / (recent.length - 1));
      })()
    : 2; // Default: assume 2% improvement per week

  const requiredImprovement = TARGET_READINESS - currentReadiness;
  const weeksNeeded = weeklyImprovementRate > 0
    ? Math.ceil(requiredImprovement / weeklyImprovementRate)
    : null;

  const projectedReadiness = Math.min(
    100,
    Math.round(currentReadiness + (weeklyImprovementRate * (daysRemaining / 7)))
  );

  const willMeetDeadline = projectedReadiness >= TARGET_READINESS;

  // Critical path suppliers — highest risk, lowest evidence
  const criticalPathSuppliers = supplierAssessments
    .filter((a) => a.score > 40)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((a) => ({ id: a.supplierId, name: a.supplierName, score: a.score, tier: a.tier }));

  // Top workspace-level risks
  const allFactors = supplierAssessments.flatMap((a) => a.factors);
  const factorTotals = new Map<string, number>();
  for (const f of allFactors) {
    factorTotals.set(f.name, (factorTotals.get(f.name) ?? 0) + f.contribution);
  }
  const topRisks: RiskFactor[] = Array.from(factorTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, contribution]) => ({
      name,
      contribution: Math.round(contribution / Math.max(1, supplierAssessments.length)),
      description: `Affects ${allFactors.filter((f) => f.name === name).length} suppliers`,
    }));

  return {
    overallScore,
    overallTier,
    supplierAssessments,
    topRisks,
    failurePrediction: {
      willMeetDeadline,
      projectedReadiness,
      daysRemaining,
      weeksNeeded,
      weeklyImprovementRate: Math.round(weeklyImprovementRate * 10) / 10,
    },
    criticalPathSuppliers,
    generatedAt: new Date().toISOString(),
  };
}

// ─── DDS Readiness Assessment ──────────────────────────────────────────────

export type DdsReadinessResult = {
  supplierId: string;
  supplierName: string;
  commodity: string;
  country: string;
  isReady: boolean;
  readinessScore: number; // 0-100
  blockers: Array<{ type: string; message: string; severity: "critical" | "warning" }>;
  recommendations: string[];
  estimatedGapDays: number | null;
};

/**
 * Assess whether a supplier is ready for a EUDR Due Diligence Statement submission.
 * Returns blockers and recommendations for the AI DDS Generator.
 */
export function assessDdsReadiness(supplier: {
  id: string;
  name: string;
  country: string;
  commodity: string;
  evidence: number; // 0-100%
  plots: number;
  risk: string;
  status: string;
}, extraContext?: {
  hasGeolocation?: boolean;
  documentCount?: number;
  hasGfwClearance?: boolean;
  evidenceTypes?: string[];
}): DdsReadinessResult {
  const { country, commodity, evidence, plots } = supplier;
  const {
    hasGeolocation = plots > 0,
    documentCount = 0,
    hasGfwClearance = false,
    evidenceTypes = [],
  } = extraContext ?? {};

  const blockers: DdsReadinessResult["blockers"] = [];
  const recommendations: string[] = [];

  // Critical blockers
  if (plots === 0) {
    blockers.push({ type: "no_plots", message: "No production plots mapped — EUDR requires geolocation data for all production areas", severity: "critical" });
  }
  if (!hasGeolocation) {
    blockers.push({ type: "no_geolocation", message: "Plot coordinates missing — polygon or point coordinates required", severity: "critical" });
  }
  if (evidence < 30) {
    blockers.push({ type: "low_evidence", message: `Evidence coverage at ${evidence}% — minimum 80% required for DDS submission`, severity: "critical" });
  }
  if (documentCount === 0) {
    blockers.push({ type: "no_documents", message: "No evidence documents uploaded — certification, sustainability standard, or self-declaration required", severity: "critical" });
  }

  // Warnings
  if (evidence >= 30 && evidence < 80) {
    blockers.push({ type: "partial_evidence", message: `Evidence coverage at ${evidence}% — recommend reaching 80% before submission`, severity: "warning" });
  }
  if (!hasGfwClearance && supplier.risk !== "Low" && supplier.risk !== "Minimal") {
    blockers.push({ type: "gfw_not_cleared", message: "GFW deforestation check not cleared — run GFW scan before DDS submission", severity: "warning" });
  }
  if (!evidenceTypes.includes("certification") && !evidenceTypes.includes("sustainability_standard")) {
    recommendations.push("Upload a sustainability certification (e.g. RSPO, FSC, Rainforest Alliance) or provide a self-declaration");
  }
  if (!evidenceTypes.includes("land_title") && !evidenceTypes.includes("land_ownership")) {
    recommendations.push("Upload land title or lease agreement to confirm legal land use");
  }

  // Compute readiness score
  const criticalCount = blockers.filter((b) => b.severity === "critical").length;
  const warningCount = blockers.filter((b) => b.severity === "warning").length;
  const baseScore = Math.max(0, 100 - criticalCount * 25 - warningCount * 10);
  const evidenceBonus = Math.min(20, Math.round(evidence / 5));
  const readinessScore = Math.min(100, baseScore + evidenceBonus);
  const isReady = criticalCount === 0 && readinessScore >= 75;

  // Estimate days to ready
  const estimatedGapDays =
    criticalCount > 0
      ? Math.max(7, criticalCount * 14 + Math.round((80 - evidence) / 5))
      : null;

  return {
    supplierId: supplier.id,
    supplierName: supplier.name,
    commodity,
    country,
    isReady,
    readinessScore,
    blockers,
    recommendations,
    estimatedGapDays,
  };
}

/**
 * Run DDS readiness across all workspace suppliers and return a prioritised list.
 */
export function assessWorkspaceDdsReadiness(
  suppliers: Parameters<typeof assessDdsReadiness>[0][]
): { ready: DdsReadinessResult[]; notReady: DdsReadinessResult[]; totalScore: number } {
  const results = suppliers.map((s) => assessDdsReadiness(s));
  const ready = results.filter((r) => r.isReady);
  const notReady = results.filter((r) => !r.isReady).sort((a, b) => b.readinessScore - a.readinessScore);
  const totalScore = results.length > 0
    ? Math.round(results.reduce((s, r) => s + r.readinessScore, 0) / results.length)
    : 0;
  return { ready, notReady, totalScore };
}

// ─── Workspace Health Scoring ─────────────────────────────────────────────

export type WorkspaceHealthGrade = "A" | "B" | "C" | "D" | "F";

export type WorkspaceHealthReport = {
  grade: WorkspaceHealthGrade;
  score: number; // 0-100
  breakdown: {
    supplierReadiness: number;
    evidenceCoverage: number;
    plotCoverage: number;
    gfwClearance: number;
    ddsReadiness: number;
  };
  priority1Actions: string[];
  weeklyProgress: string;
};

/**
 * Compute a composite workspace health score and letter grade.
 * Used in dashboard header and email digests.
 */
export function computeWorkspaceHealth(data: {
  workspaceReadiness: number;
  supplierCount: number;
  highRiskCount: number;
  suppliersWithPlots: number;
  suppliersWithEvidence: number;
  gfwAlertActive: number;
  ddsReadyCount: number;
}): WorkspaceHealthReport {
  const {
    workspaceReadiness,
    supplierCount,
    highRiskCount,
    suppliersWithPlots,
    suppliersWithEvidence,
    gfwAlertActive,
    ddsReadyCount,
  } = data;

  const total = Math.max(1, supplierCount);

  const supplierReadiness = workspaceReadiness;
  const evidenceCoverage = Math.round((suppliersWithEvidence / total) * 100);
  const plotCoverage = Math.round((suppliersWithPlots / total) * 100);
  const gfwClearance = Math.max(0, 100 - Math.round((gfwAlertActive / total) * 100));
  const ddsReadiness = Math.round((ddsReadyCount / total) * 100);

  // Weighted composite
  const score = Math.round(
    supplierReadiness * 0.30 +
    evidenceCoverage * 0.25 +
    plotCoverage * 0.20 +
    gfwClearance * 0.15 +
    ddsReadiness * 0.10
  );

  const grade: WorkspaceHealthGrade =
    score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : score >= 40 ? "D" : "F";

  // Priority 1 actions (ordered by impact)
  const priority1Actions: string[] = [];
  if (evidenceCoverage < 50)
    priority1Actions.push(`Upload evidence for ${total - suppliersWithEvidence} supplier(s) without any documents`);
  if (plotCoverage < 60)
    priority1Actions.push(`Map production plots for ${total - suppliersWithPlots} supplier(s)`);
  if (gfwAlertActive > 0)
    priority1Actions.push(`Resolve ${gfwAlertActive} active GFW deforestation alert(s)`);
  if (highRiskCount > 0)
    priority1Actions.push(`Address ${highRiskCount} high-risk supplier(s) with critical compliance gaps`);
  if (ddsReadyCount === 0 && supplierCount > 0)
    priority1Actions.push("Complete evidence for at least one supplier to enable DDS generation");

  const daysToDeadline = Math.max(0, Math.ceil((new Date("2026-12-30").getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
  const weeklyProgress =
    score >= 90
      ? "On track for EUDR compliance — maintain current pace"
      : daysToDeadline < 90
        ? `${daysToDeadline} days remaining — critical to accelerate evidence collection`
        : `${Math.ceil(daysToDeadline / 7)} weeks remaining — steady progress needed`;

  return {
    grade,
    score,
    breakdown: { supplierReadiness, evidenceCoverage, plotCoverage, gfwClearance, ddsReadiness },
    priority1Actions: priority1Actions.slice(0, 3),
    weeklyProgress,
  };
}

// ─── Slack Notification Payloads ─────────────────────────────────────────

export type SlackNotificationPayload = {
  text: string;
  blocks?: object[];
};

/**
 * Build a Slack Block Kit message for a workspace risk alert.
 * Used with Slack webhook integrations (delight feature 11.15).
 */
export function buildSlackRiskAlert(params: {
  workspaceName: string;
  supplierName: string;
  riskTier: string;
  score: number;
  reason: string;
  actionUrl: string;
}): SlackNotificationPayload {
  const { workspaceName, supplierName, riskTier, score, reason, actionUrl } = params;
  const emoji = riskTier === "Critical" ? "🔴" : riskTier === "High" ? "🟠" : "🟡";

  return {
    text: `${emoji} *${riskTier} risk alert* — ${supplierName} | ${workspaceName}`,
    blocks: [
      {
        type: "header",
        text: { type: "plain_text", text: `${emoji} ${riskTier} Risk Alert — Terravyr` },
      },
      {
        type: "section",
        fields: [
          { type: "mrkdwn", text: `*Supplier:*\n${supplierName}` },
          { type: "mrkdwn", text: `*Risk Score:*\n${score}/100 (${riskTier})` },
          { type: "mrkdwn", text: `*Workspace:*\n${workspaceName}` },
          { type: "mrkdwn", text: `*Reason:*\n${reason}` },
        ],
      },
      {
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "View Supplier" },
            style: "primary",
            url: actionUrl,
          },
        ],
      },
      {
        type: "context",
        elements: [
          {
            type: "mrkdwn",
            text: `Sent by Terravyr · ${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}`,
          },
        ],
      },
    ],
  };
}

/**
 * Build a Slack Block Kit message for an evidence expiry warning.
 */
export function buildSlackExpiryAlert(params: {
  workspaceName: string;
  expiringCount: number;
  expiredCount: number;
  actionUrl: string;
}): SlackNotificationPayload {
  const { workspaceName, expiringCount, expiredCount, actionUrl } = params;

  return {
    text: `⚠️ Evidence expiry alert — ${expiringCount} document(s) expiring soon | ${workspaceName}`,
    blocks: [
      {
        type: "header",
        text: { type: "plain_text", text: "⚠️ Evidence Expiry Alert — Terravyr" },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*${workspaceName}* has compliance documents approaching expiry:\n• *${expiringCount}* document(s) expiring within 30 days${expiredCount > 0 ? `\n• *${expiredCount}* document(s) already expired` : ""}`,
        },
      },
      {
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "Review Evidence" },
            style: "danger",
            url: actionUrl,
          },
        ],
      },
    ],
  };
}

/**
 * Send a notification to a Slack webhook URL.
 * Used by cron jobs and workflow triggers for 11.15 integration.
 */
export async function sendSlackNotification(
  webhookUrl: string,
  payload: SlackNotificationPayload,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      return { ok: false, error: `Slack responded with ${response.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Unknown error" };
  }
}

// ─── Supply Chain Graph Data Builder ─────────────────────────────────────

/**
 * Build supply chain graph nodes from workspace supplier data.
 * Used by the /risk page and future supply chain visualisation routes.
 * Generates a simplified two-tier hierarchy: brand (tier 0) → producers (tier 1) → farms (tier 2).
 */
export function buildSupplyChainGraphData(params: {
  workspaceName: string;
  suppliers: Array<{
    id: string;
    name: string;
    country: string;
    commodity: string;
    risk: string;
    plots: number;
  }>;
}): ChainNode[] {
  const { workspaceName, suppliers } = params;

  const mapRisk = (risk: string): ChainNode["risk"] => {
    const r = risk.toLowerCase();
    if (r === "critical") return "Critical";
    if (r === "high") return "High";
    if (r === "medium") return "Medium";
    if (r === "low") return "Low";
    return "Minimal";
  };

  const brand: ChainNode = {
    id: "brand",
    label: workspaceName,
    type: "brand",
    tier: 0,
    risk: "Minimal",
    children: suppliers.map((s) => s.id),
  };

  const supplierNodes: ChainNode[] = suppliers.map((s) => ({
    id: s.id,
    label: s.name,
    type: "producer",
    tier: 1,
    risk: mapRisk(s.risk),
    country: s.country,
    commodity: s.commodity,
    children: [],
  }));

  return [brand, ...supplierNodes];
}
// ─── Onboarding Checklist Builder ─────────────────────────────────────────

export type OnboardingChecklistItem = {
  id: string;
  label: string;
  description: string;
  completed: boolean;
  href: string;
  priority: "critical" | "high" | "medium";
};

/**
 * Generate a context-aware onboarding checklist for a new workspace.
 * Satisfies DELIGHT_FEATURES.md item 11.4 (onboarding checklist).
 */
export function buildOnboardingChecklist(data: {
  supplierCount: number;
  plotCount: number;
  documentCount: number;
  reportCount: number;
  hasMfa: boolean;
  hasApiKey: boolean;
  hasWebhook: boolean;
  workspaceReadiness: number;
}): OnboardingChecklistItem[] {
  const { supplierCount, plotCount, documentCount, reportCount, hasMfa, hasApiKey, workspaceReadiness } = data;

  return [
    {
      id: "add-first-supplier",
      label: "Add your first supplier",
      description: "Create a supplier record with country and commodity information",
      completed: supplierCount > 0,
      href: "/suppliers",
      priority: "critical",
    },
    {
      id: "map-plots",
      label: "Map production plots",
      description: "Add GPS coordinates or polygon boundaries for at least one supplier",
      completed: plotCount > 0,
      href: "/plots",
      priority: "critical",
    },
    {
      id: "upload-evidence",
      label: "Upload evidence documents",
      description: "Upload certifications, land titles, or sustainability standards for AI extraction",
      completed: documentCount > 0,
      href: "/evidence",
      priority: "critical",
    },
    {
      id: "generate-report",
      label: "Generate your first audit pack",
      description: "Create a EUDR-ready compliance report for a supplier",
      completed: reportCount > 0,
      href: "/reports",
      priority: "high",
    },
    {
      id: "enable-mfa",
      label: "Enable two-factor authentication",
      description: "Secure your account with TOTP authenticator or SMS",
      completed: hasMfa,
      href: "/account/security",
      priority: "high",
    },
    {
      id: "invite-team",
      label: "Invite your team",
      description: "Add analysts and viewers to collaborate on compliance",
      completed: false, // Always show — invite is always available
      href: "/admin",
      priority: "medium",
    },
    {
      id: "create-api-key",
      label: "Create an API key",
      description: "Integrate Terravyr with your existing systems via the REST API",
      completed: hasApiKey,
      href: "/developers",
      priority: "medium",
    },
    {
      id: "review-readiness",
      label: "Reach 80% workspace readiness",
      description: "Complete evidence coverage for all suppliers to meet EUDR threshold",
      completed: workspaceReadiness >= 80,
      href: "/risk",
      priority: "high",
    },
  ];
}

// ─── EUDR Deadline Utilities ─────────────────────────────────────────────

const EUDR_ENFORCEMENT_DATE = new Date("2026-12-30T00:00:00Z");
const EUDR_SMALL_OPERATOR_DATE = new Date("2027-06-30T00:00:00Z");

export type EudrDeadlineStatus = {
  mainDeadline: Date;
  smallOperatorDeadline: Date;
  daysToMain: number;
  daysToSmallOperator: number;
  urgency: "critical" | "high" | "medium" | "low" | "met";
  countdownLabel: string;
  milestones: Array<{ label: string; date: string; passed: boolean }>;
};

/**
 * Compute EUDR deadline status and countdown milestones.
 * Used across dashboard, trust page, and email digests.
 */
export function getEudrDeadlineStatus(): EudrDeadlineStatus {
  const now = Date.now();
  const daysToMain = Math.max(0, Math.ceil((EUDR_ENFORCEMENT_DATE.getTime() - now) / (1000 * 60 * 60 * 24)));
  const daysToSmallOperator = Math.max(0, Math.ceil((EUDR_SMALL_OPERATOR_DATE.getTime() - now) / (1000 * 60 * 60 * 24)));

  const urgency: EudrDeadlineStatus["urgency"] =
    daysToMain === 0 ? "met" :
    daysToMain <= 30 ? "critical" :
    daysToMain <= 90 ? "high" :
    daysToMain <= 180 ? "medium" : "low";

  const countdownLabel =
    daysToMain === 0 ? "EUDR enforcement active" :
    daysToMain === 1 ? "1 day until enforcement" :
    daysToMain <= 30 ? `${daysToMain} days remaining` :
    daysToMain <= 90 ? `${Math.ceil(daysToMain / 7)} weeks remaining` :
    `${Math.ceil(daysToMain / 30)} months remaining`;

  const milestones = [
    { label: "Internal readiness review", date: "2026-09-01", passed: now > new Date("2026-09-01").getTime() },
    { label: "Supplier portal invitations sent", date: "2026-10-01", passed: now > new Date("2026-10-01").getTime() },
    { label: "Evidence collection complete", date: "2026-11-15", passed: now > new Date("2026-11-15").getTime() },
    { label: "DDS submissions filed", date: "2026-12-01", passed: now > new Date("2026-12-01").getTime() },
    { label: "EUDR enforcement (large operators)", date: "2026-12-30", passed: now > EUDR_ENFORCEMENT_DATE.getTime() },
    { label: "EUDR enforcement (small operators)", date: "2027-06-30", passed: now > EUDR_SMALL_OPERATOR_DATE.getTime() },
  ];

  return {
    mainDeadline: EUDR_ENFORCEMENT_DATE,
    smallOperatorDeadline: EUDR_SMALL_OPERATOR_DATE,
    daysToMain,
    daysToSmallOperator,
    urgency,
    countdownLabel,
    milestones,
  };
}
