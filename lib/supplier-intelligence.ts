/**
 * Supplier Intelligence Engine (V7 Phase 2 — Supplier Intelligence Center).
 *
 * Composes per-supplier scores (health, risk, compliance, readiness, trend) from
 * REAL supplier data, the deterministic risk model (`assessSupplierRisk`), and the
 * Evidence Intelligence engine. Produces a recommendation list. No fabricated
 * values — every number traces to supplier/evidence/plot records.
 */

import { assessSupplierRisk } from "@/lib/ai-risk";
import {
  summarizeEvidenceIntelligence,
  type EvidenceDocInput,
  type EvidenceIntelligence as EvidenceItem,
  type EvidenceIntelligenceSummary,
} from "@/lib/evidence-intelligence";

export type SupplierScoreBreakdown = {
  health: number;      // composite 0-100 (higher = healthier)
  risk: number;        // 0-100 (higher = more risk)
  compliance: number;  // 0-100 EUDR readiness for this supplier
  readiness: number;   // 0-100 (evidence coverage)
  trend: number;       // -100..100 recent movement (activity-derived proxy)
};

export type SupplierRecommendation = {
  priority: number;
  title: string;
  detail: string;
  impact: "high" | "medium" | "low";
};

export type SupplierTimelineItem = {
  time: string;
  label: string;
  kind: "evidence" | "plot" | "portal" | "activity" | "risk";
};

export type SupplierIntelligence = {
  supplierId: string;
  supplierName: string;
  scores: SupplierScoreBreakdown;
  healthGrade: "A" | "B" | "C" | "D" | "F";
  riskTier: string;
  riskFactors: Array<{ name: string; contribution: number; description: string }>;
  evidence: { items: EvidenceItem[]; summary: EvidenceIntelligenceSummary };
  recommendations: SupplierRecommendation[];
  timeline: SupplierTimelineItem[];
};

export type SupplierIntelligenceInput = {
  supplier: {
    id: string;
    name: string;
    country: string;
    commodity: string;
    evidence: number; // 0-100 evidencePct
    plots: number;
    risk: string;
    status: string;
  };
  documents: EvidenceDocInput[];
  /** Recent supplier activity (audit log) for timeline + trend, newest first. */
  activity?: Array<{ action: string; target: string; time: string }>;
  now?: Date;
};

function gradeFor(score: number): SupplierIntelligence["healthGrade"] {
  return score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : score >= 40 ? "D" : "F";
}

export function buildSupplierIntelligence(input: SupplierIntelligenceInput): SupplierIntelligence {
  const now = input.now ?? new Date();
  const { supplier, documents } = input;
  const activity = input.activity ?? [];

  const riskAssessment = assessSupplierRisk(supplier, { documentCount: documents.length });
  const evidence = summarizeEvidenceIntelligence(documents, now);

  const readiness = Math.max(0, Math.min(100, supplier.evidence));
  const compliance = Math.round(
    readiness * 0.5 +
      (supplier.plots > 0 ? 20 : 0) +
      (evidence.summary.documentCount > 0 ? Math.min(20, evidence.summary.averageOverall * 0.2) : 0) +
      (evidence.summary.expiredCount === 0 ? 10 : 0),
  );

  // Trend proxy: recent activity volume in last 30 days vs older (real audit data).
  const recent = activity.filter((a) => {
    const t = new Date(a.time).getTime();
    return Number.isFinite(t) && now.getTime() - t <= 30 * 24 * 60 * 60 * 1000;
  }).length;
  const trend = Math.max(-100, Math.min(100, recent * 12 - (evidence.summary.expiredCount * 15)));

  // Health composite: readiness, inverse risk, compliance, evidence quality.
  const health = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        readiness * 0.3 +
          (100 - riskAssessment.score) * 0.3 +
          compliance * 0.25 +
          evidence.summary.averageOverall * 0.15,
      ),
    ),
  );

  const scores: SupplierScoreBreakdown = {
    health,
    risk: riskAssessment.score,
    compliance: Math.min(100, compliance),
    readiness,
    trend,
  };

  // Recommendations — derived from the actual gaps.
  const recommendations: SupplierRecommendation[] = [];
  if (supplier.plots === 0) {
    recommendations.push({ priority: 0, title: "Map production plots", detail: "EUDR requires geolocation for every production area. No plots are mapped for this supplier.", impact: "high" });
  }
  if (readiness < 30) {
    recommendations.push({ priority: 1, title: "Collect baseline evidence", detail: `Evidence coverage is ${readiness}%. Send a supplier portal request for certifications and declarations.`, impact: "high" });
  } else if (readiness < 80) {
    recommendations.push({ priority: 2, title: "Close evidence gap to 80%", detail: `Coverage is ${readiness}%. Reach the 80% EUDR threshold by collecting the missing document types.`, impact: "medium" });
  }
  if (evidence.summary.expiredCount > 0) {
    recommendations.push({ priority: 1, title: `Renew ${evidence.summary.expiredCount} expired document(s)`, detail: "Expired evidence reduces compliance and DDS eligibility.", impact: "high" });
  }
  for (const finding of evidence.summary.topFindings.slice(0, 2)) {
    recommendations.push({ priority: 3, title: finding.message, detail: finding.improvement, impact: finding.severity === "critical" ? "high" : finding.severity === "warning" ? "medium" : "low" });
  }
  if (recommendations.length === 0) {
    recommendations.push({ priority: 5, title: "Maintain evidence currency", detail: "This supplier is in good standing. Keep documents current as the EUDR deadline approaches.", impact: "low" });
  }

  // Timeline from real records (evidence updates + activity).
  const timeline: SupplierTimelineItem[] = [
    ...documents.slice(0, 8).map((d) => ({
      time: String(d.updatedAt ?? d.createdAt ?? ""),
      label: `${d.type}: ${d.title} (${d.status})`,
      kind: "evidence" as const,
    })),
    ...activity.slice(0, 8).map((a) => ({ time: a.time, label: a.action.replace(/[._]/g, " "), kind: "activity" as const })),
  ]
    .filter((t) => t.time)
    .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
    .slice(0, 10);

  return {
    supplierId: supplier.id,
    supplierName: supplier.name,
    scores,
    healthGrade: gradeFor(health),
    riskTier: riskAssessment.tier,
    riskFactors: riskAssessment.factors.slice(0, 5),
    evidence,
    recommendations: recommendations.sort((a, b) => a.priority - b.priority).slice(0, 6),
    timeline,
  };
}
