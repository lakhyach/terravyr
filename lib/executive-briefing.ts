/**
 * Executive Briefing Engine (V8 Phase 2).
 *
 * Composes weekly / monthly / quarterly / board / investor / compliance briefs from
 * the unified WorkspaceInsights layer. Text is DETERMINISTICALLY assembled from real
 * workspace facts (no AI generation, no fabricated figures) so every sentence traces
 * to a number in the insights object.
 */

import type { WorkspaceInsights } from "@/lib/workspace-insights";

export type BriefType = "weekly" | "monthly" | "quarterly" | "board" | "investor" | "compliance";

export type BriefSection = { heading: string; body: string; bullets?: string[] };

export type ExecutiveBrief = {
  type: BriefType;
  title: string;
  period: string;
  generatedAt: string;
  summary: string;
  sections: BriefSection[];
};

const TITLES: Record<BriefType, string> = {
  weekly: "Weekly Executive Brief",
  monthly: "Monthly Executive Brief",
  quarterly: "Quarterly Executive Brief",
  board: "Board Compliance Brief",
  investor: "Investor Brief",
  compliance: "Compliance Officer Brief",
};

function periodLabel(type: BriefType, now: Date): string {
  const d = now.toISOString().slice(0, 10);
  if (type === "weekly") return `Week ending ${d}`;
  if (type === "monthly") return now.toLocaleDateString("en", { month: "long", year: "numeric" });
  if (type === "quarterly") return `Q${Math.ceil((now.getMonth() + 1) / 3)} ${now.getFullYear()}`;
  return `As of ${d}`;
}

function currentStateSection(insights: WorkspaceInsights): BriefSection {
  const { readiness, risk, evidence, suppliers } = insights;
  return {
    heading: "Current state",
    body: `Workspace readiness is ${readiness.score}% (Grade ${readiness.grade}) across ${suppliers.total} suppliers, with ${readiness.daysToDeadline} days to the EUDR enforcement deadline.`,
    bullets: [
      `Overall risk: ${risk.overallScore}/100 (${risk.overallTier}); ${risk.highRiskCount} high-risk supplier(s).`,
      `Evidence base: ${evidence.documentCount} document(s), average quality ${evidence.averageOverall}/100, ${evidence.expiredCount} expired.`,
      `DDS: ${insights.dds.ready} ready, ${insights.dds.notReady} not ready (avg readiness ${insights.dds.totalScore}%).`,
    ],
  };
}

function risksSection(insights: WorkspaceInsights): BriefSection {
  return {
    heading: "Top risks",
    body: insights.executive.topRisks.length
      ? "The most material risk factors across the supply base:"
      : "No material workspace-level risk factors detected.",
    bullets: insights.executive.topRisks.map((r) => `${r.label} — ${r.detail}`),
  };
}

function opportunitiesSection(insights: WorkspaceInsights): BriefSection {
  return {
    heading: "Top opportunities",
    body: insights.executive.topOpportunities.length
      ? "Highest-leverage actions to advance readiness:"
      : "No outstanding high-impact actions — maintain current evidence currency.",
    bullets: insights.executive.topOpportunities.map((o) => `${o.label} — ${o.detail}`),
  };
}

function forecastSection(insights: WorkspaceInsights): BriefSection {
  const f = insights.forecast;
  return {
    heading: "Forecast",
    body: `${f.narrative.currentPace} ${f.narrative.recommended}`,
    bullets: f.readiness.map(
      (p) => `${p.horizonDays}d — do nothing: ${p.doNothing}%, current pace: ${p.currentPace}%, with recommended actions: ${p.recommendedActions}%.`,
    ),
  };
}

function actionsSection(insights: WorkspaceInsights): BriefSection {
  return {
    heading: "Recommended actions",
    body: "Prioritized by compliance impact (from the Next Best Actions engine):",
    bullets: insights.nextBestActions.slice(0, 5).map(
      (a, i) => `${i + 1}. ${a.title}${a.estimatedReadinessGain > 0 ? ` (~+${a.estimatedReadinessGain}% readiness)` : ""} — ${a.cta}.`,
    ),
  };
}

function supplierSection(insights: WorkspaceInsights): BriefSection {
  return {
    heading: "Supplier intelligence",
    body: insights.suppliers.spotlight.length
      ? "Highest-risk suppliers requiring attention:"
      : "No suppliers registered yet.",
    bullets: insights.suppliers.spotlight.map(
      (s) => `${s.supplierName} — health ${s.scores.health}/100 (Grade ${s.healthGrade}), risk ${s.scores.risk}/100, readiness ${s.scores.readiness}%.`,
    ),
  };
}

function expectedOutcomesSection(insights: WorkspaceInsights): BriefSection {
  const f = insights.forecast;
  const at90 = f.readiness.find((p) => p.horizonDays === 90);
  return {
    heading: "Expected outcomes",
    body: at90
      ? `If no action is taken, readiness trends toward ${at90.doNothing}% in 90 days. Completing the recommended actions projects ${at90.recommendedActions}% — a ${Math.max(0, at90.recommendedActions - at90.doNothing)} point difference.`
      : "Insufficient data for an outcome projection.",
  };
}

export function buildExecutiveBrief(
  type: BriefType,
  insights: WorkspaceInsights,
  now: Date = new Date(),
): ExecutiveBrief {
  const base: BriefSection[] = [currentStateSection(insights), risksSection(insights), opportunitiesSection(insights)];

  let sections: BriefSection[];
  switch (type) {
    case "board":
      sections = [
        ...base,
        supplierSection(insights),
        forecastSection(insights),
        expectedOutcomesSection(insights),
        {
          heading: "Board recommendations",
          body: insights.forecast.willMeetDeadline
            ? "The compliance programme is on track for the EUDR deadline. Maintain investment at current levels and monitor high-risk suppliers."
            : "The programme is at risk of missing the EUDR deadline. Authorize accelerated evidence collection and prioritize the high-risk supply base.",
        },
      ];
      break;
    case "investor":
      sections = [
        currentStateSection(insights),
        {
          heading: "Compliance posture & exposure",
          body: `${insights.readiness.score}% readiness with ${insights.risk.highRiskCount} high-risk suppliers. EUDR penalties can reach 4% of EU turnover; the platform's evidence base and forecast quantify residual exposure.`,
        },
        forecastSection(insights),
        opportunitiesSection(insights),
      ];
      break;
    case "compliance":
      sections = [
        currentStateSection(insights),
        risksSection(insights),
        {
          heading: "Evidence intelligence",
          body: `Average evidence quality ${insights.evidence.averageOverall}/100 across ${insights.evidence.documentCount} documents; ${insights.evidence.expiredCount} expired.`,
          bullets: insights.evidence.topFindings.map((finding) => `${finding.message} — ${finding.improvement}`),
        },
        supplierSection(insights),
        actionsSection(insights),
      ];
      break;
    case "quarterly":
      sections = [...base, supplierSection(insights), forecastSection(insights), actionsSection(insights), expectedOutcomesSection(insights)];
      break;
    case "monthly":
      sections = [...base, forecastSection(insights), actionsSection(insights)];
      break;
    case "weekly":
    default:
      sections = [currentStateSection(insights), opportunitiesSection(insights), actionsSection(insights)];
      break;
  }

  return {
    type,
    title: TITLES[type],
    period: periodLabel(type, now),
    generatedAt: now.toISOString(),
    summary: insights.executive.headline,
    sections,
  };
}
