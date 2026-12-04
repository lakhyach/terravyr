/**
 * Workspace Insights (V8 Phase 6) — the unified intelligence layer.
 *
 * Single source of truth that composes the existing V6/V7 engines (risk, evidence
 * intelligence, supplier intelligence, next-best-actions) plus the V8 forecast
 * engine into one object. Copilot, executive briefs, the command center, and
 * reports all consume THIS — no duplicated intelligence logic. Pure + deterministic
 * over a `WorkspaceData` snapshot.
 */

import type { WorkspaceData } from "@/lib/workspace-data";
import { analyseWorkspaceRisk, assessWorkspaceDdsReadiness, type WorkspaceRiskAssessment } from "@/lib/ai-risk";
import {
  summarizeEvidenceIntelligence,
  type EvidenceDocInput,
  type EvidenceIntelligenceSummary,
} from "@/lib/evidence-intelligence";
import { buildSupplierIntelligence, type SupplierIntelligence } from "@/lib/supplier-intelligence";
import { generateNextBestActions, type NextBestAction } from "@/lib/workflow-assistant";
import { buildForecast, type WorkspaceForecast } from "@/lib/forecast-engine";

const EUDR_DEADLINE = new Date("2026-12-30T00:00:00Z");

export type ExecutiveHighlight = { label: string; detail: string };

export type WorkspaceInsights = {
  generatedAt: string;
  readiness: {
    score: number;
    grade: "A" | "B" | "C" | "D" | "F";
    evidenceAverage: number;
    daysToDeadline: number;
  };
  risk: {
    overallScore: number;
    overallTier: string;
    topFactors: WorkspaceRiskAssessment["topRisks"];
    criticalPath: WorkspaceRiskAssessment["criticalPathSuppliers"];
    highRiskCount: number;
  };
  evidence: EvidenceIntelligenceSummary;
  suppliers: {
    total: number;
    /** Intelligence for the highest-risk suppliers (bounded). */
    spotlight: SupplierIntelligence[];
  };
  dds: { ready: number; notReady: number; totalScore: number };
  forecast: WorkspaceForecast;
  nextBestActions: NextBestAction[];
  executive: {
    headline: string;
    topRisks: ExecutiveHighlight[];
    topOpportunities: ExecutiveHighlight[];
  };
};

function gradeFor(score: number): WorkspaceInsights["readiness"]["grade"] {
  return score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : score >= 40 ? "D" : "F";
}

function toEvidenceInputs(data: WorkspaceData): EvidenceDocInput[] {
  return data.documents.map((d) => ({
    id: d.id,
    title: d.title,
    type: d.type,
    status: d.status,
    confidence: d.confidence,
    expiresAt: d.expiresAt ?? null,
    lifecycleState: d.lifecycleState ?? null,
    missing: d.missing ?? [],
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  }));
}

export function buildWorkspaceInsights(data: WorkspaceData, now: Date = new Date()): WorkspaceInsights {
  const daysToDeadline = Math.max(0, Math.ceil((EUDR_DEADLINE.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));

  const risk = analyseWorkspaceRisk(data);
  const ddsReadiness = assessWorkspaceDdsReadiness(
    data.suppliers.map((s) => ({
      id: s.id, name: s.name, country: s.country, commodity: s.commodity,
      evidence: s.evidence, plots: s.plots, risk: s.risk, status: s.status,
    })),
  );
  const evidenceInputs = toEvidenceInputs(data);
  const { summary: evidence } = summarizeEvidenceIntelligence(evidenceInputs, now);

  const highRiskCount = data.suppliers.filter((s) => s.risk === "High" || s.risk === "Critical").length;

  // Supplier intelligence spotlight — the highest-risk suppliers (bounded to 5).
  const riskById = new Map(risk.supplierAssessments.map((a) => [a.supplierId, a.score]));
  const spotlightSuppliers = [...data.suppliers]
    .sort((a, b) => (riskById.get(b.id) ?? 0) - (riskById.get(a.id) ?? 0))
    .slice(0, 5);
  const docsBySupplier = new Map<string, EvidenceDocInput[]>();
  for (const d of data.documents) {
    if (!d.supplierId) continue;
    const list = docsBySupplier.get(d.supplierId) ?? [];
    list.push({
      id: d.id, title: d.title, type: d.type, status: d.status, confidence: d.confidence,
      expiresAt: d.expiresAt ?? null, lifecycleState: d.lifecycleState ?? null,
      missing: d.missing ?? [], createdAt: d.createdAt, updatedAt: d.updatedAt,
    });
    docsBySupplier.set(d.supplierId, list);
  }
  const spotlight = spotlightSuppliers.map((s) =>
    buildSupplierIntelligence({
      supplier: { id: s.id, name: s.name, country: s.country, commodity: s.commodity, evidence: s.evidence, plots: s.plots, risk: s.risk, status: s.status },
      documents: docsBySupplier.get(s.id) ?? [],
      now,
    }),
  );

  const nextBestActions = generateNextBestActions({
    data,
    highRiskSupplierCount: highRiskCount,
    ddsReadyWithoutRecord: ddsReadiness.ready.length,
    expiringEvidence: data.documents.filter((d) => d.expiresAt && new Date(d.expiresAt) > now && new Date(d.expiresAt) <= new Date(now.getTime() + 30 * 864e5)).length,
    expiredEvidence: data.documents.filter((d) => d.expiresAt && new Date(d.expiresAt) < now).length,
    alerts: data.plots.some((p) => p.gfwAlertActive)
      ? [{ type: "gfw_deforestation", severity: "critical", title: "Deforestation alert" }]
      : [],
  });

  const recommendedActionGain = nextBestActions.reduce((sum, a) => sum + a.estimatedReadinessGain, 0);

  const forecast = buildForecast({
    currentReadiness: data.metrics.workspaceReadiness,
    weeklyImprovementRate: risk.failurePrediction.weeklyImprovementRate,
    daysToDeadline,
    documentCount: data.metrics.documentCount,
    evidenceExpiries: data.documents.map((d) => d.expiresAt).filter((x): x is string => Boolean(x)),
    recommendedActionGain,
    supplierCount: data.metrics.supplierCount,
    ddsReadyCount: ddsReadiness.ready.length,
    now,
  });

  // Executive synthesis.
  const topRisks: ExecutiveHighlight[] = risk.topRisks.slice(0, 3).map((f) => ({
    label: f.name,
    detail: `${f.description} (avg +${f.contribution} risk pts)`,
  }));
  const topOpportunities: ExecutiveHighlight[] = nextBestActions
    .filter((a) => a.estimatedReadinessGain > 0)
    .slice(0, 3)
    .map((a) => ({ label: a.title, detail: `${a.description} (~+${a.estimatedReadinessGain}% readiness)` }));
  if (ddsReadiness.ready.length > 0) {
    topOpportunities.push({ label: `${ddsReadiness.ready.length} supplier(s) DDS-ready`, detail: "Generate Due Diligence Statements for suppliers above threshold." });
  }

  const headline =
    `${data.metrics.supplierCount} suppliers · ${data.metrics.workspaceReadiness}% readiness (Grade ${gradeFor(data.metrics.workspaceReadiness)}) · ` +
    `${forecast.willMeetDeadline ? "on track" : "at risk"} for the EUDR deadline (${daysToDeadline} days). ` +
    `${highRiskCount} high-risk supplier(s); ${evidence.expiredCount} expired document(s).`;

  return {
    generatedAt: now.toISOString(),
    readiness: {
      score: data.metrics.workspaceReadiness,
      grade: gradeFor(data.metrics.workspaceReadiness),
      evidenceAverage: data.metrics.evidenceAverage,
      daysToDeadline,
    },
    risk: {
      overallScore: risk.overallScore,
      overallTier: risk.overallTier,
      topFactors: risk.topRisks,
      criticalPath: risk.criticalPathSuppliers,
      highRiskCount,
    },
    evidence,
    suppliers: { total: data.metrics.supplierCount, spotlight },
    dds: { ready: ddsReadiness.ready.length, notReady: ddsReadiness.notReady.length, totalScore: ddsReadiness.totalScore },
    forecast,
    nextBestActions,
    executive: { headline, topRisks, topOpportunities },
  };
}
