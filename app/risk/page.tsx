import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  BarChart3,
  FileCheck2,
  ArrowUpRight,
  XCircle,
  AlertCircle,
} from "lucide-react";
import { AppShell, MetricCard, PageHeader } from "@/components/saas/AppShell";
import { requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";
import { analyseWorkspaceRisk, assessWorkspaceDdsReadiness, getEudrDeadlineStatus, computeWorkspaceHealth } from "@/lib/ai-risk";
import { buildWorkspaceInsights } from "@/lib/workspace-insights";
import { formatDateTime } from "@/lib/labels";
import { RiskIntelligenceField } from "@/components/saas/RiskIntelligenceFieldLazy";
import type { RiskFieldNode } from "@/components/saas/RiskIntelligenceField";

export const metadata: Metadata = {
  title: "Risk Intelligence",
  description: "AI-powered compliance risk analysis, deadline prediction, and critical path identification.",
  robots: { index: false, follow: false },
};

const TIER_COLOR: Record<string, string> = {
  Critical: "bg-red-100 text-red-700 border-red-200",
  High: "bg-orange-100 text-orange-700 border-orange-200",
  Medium: "bg-yellow-100 text-yellow-700 border-yellow-200",
  Low: "bg-green-100 text-green-700 border-green-200",
  Minimal: "bg-zinc-100 text-zinc-600 border-zinc-200",
};

const TIER_BAR: Record<string, string> = {
  Critical: "bg-red-500",
  High: "bg-orange-500",
  Medium: "bg-yellow-400",
  Low: "bg-green-500",
  Minimal: "bg-zinc-300",
};

export default async function RiskPage() {
  const user = await requireUser();
  const data = await getWorkspaceData(user.workspaceId);
  const risk = analyseWorkspaceRisk(data);
  const ddsReadiness = assessWorkspaceDdsReadiness(
    data.suppliers.map((s) => ({
      id: s.id,
      name: s.name,
      country: s.country,
      commodity: s.commodity,
      evidence: s.evidence,
      plots: s.plots,
      risk: s.risk,
      status: s.status,
    }))
  );

  const insights = buildWorkspaceInsights(data);
  const supplierById = new Map(data.suppliers.map((s) => [s.id, s]));
  const attentionFor = (tier: string): RiskFieldNode["attention"] =>
    tier === "Critical" || tier === "High" ? "now" : tier === "Medium" ? "next" : "later";
  const riskFieldNodes: RiskFieldNode[] = risk.supplierAssessments.map((a) => {
    const s = supplierById.get(a.supplierId);
    return {
      id: a.supplierId,
      name: a.supplierName,
      country: s?.country ?? "—",
      commodity: s?.commodity ?? "—",
      score: a.score,
      tier: a.tier,
      evidence: s?.evidence ?? 0,
      attention: attentionFor(a.tier),
      topFactor: a.factors[0]?.name ?? "",
      recommendation: a.recommendation,
    };
  });
  const horizons = insights.forecast.readiness;
  const lastHorizon = horizons[horizons.length - 1];
  const riskForecast = {
    current: data.metrics.workspaceReadiness,
    projected: insights.forecast.projectedReadinessAtDeadline,
    mitigated: lastHorizon?.recommendedActions ?? insights.forecast.projectedReadinessAtDeadline,
    willMeet: insights.forecast.willMeetDeadline,
    days: insights.readiness.daysToDeadline,
    weeklyRate: insights.forecast.weeklyImprovementRate,
  };

  const eudrStatus = getEudrDeadlineStatus();

  const healthReport = computeWorkspaceHealth({
    workspaceReadiness: data.metrics.workspaceReadiness,
    supplierCount: data.metrics.supplierCount,
    highRiskCount: data.suppliers.filter((s) => s.risk === "High" || s.risk === "Critical").length,
    suppliersWithPlots: data.suppliers.filter((s) => s.plots > 0).length,
    suppliersWithEvidence: data.suppliers.filter((s) => s.evidence > 0).length,
    gfwAlertActive: data.plots.filter((p) => p.gfwAlertActive).length,
    ddsReadyCount: ddsReadiness.ready.length,
  });

  const { failurePrediction: fp } = risk;
  const deadlineOk = fp.willMeetDeadline;

  return (
    <AppShell active="/risk">
      <PageHeader
        eyebrow="AI-Powered Analysis"
        title="Risk Intelligence"
        copy="Predictive compliance risk scoring, deadline modelling, and critical path identification across your supply chain."
        action={
          <Link
            href="/reports"
            className="flex items-center gap-1.5 rounded-full bg-green-900 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-white transition hover:-translate-y-0.5"
          >
            <BarChart3 className="size-4" />
            Export Risk Report
          </Link>
        }
      />

      {/* Overview metrics */}
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <MetricCard
          label="Health Grade"
          value={healthReport.grade}
          detail={`${healthReport.score}/100 composite`}
          tone={healthReport.grade === "A" || healthReport.grade === "B" ? "light" : "dark"}
        />
        <MetricCard
          label="Overall Risk Score"
          value={`${risk.overallScore}/100`}
          detail={`${risk.overallTier} risk tier`}
        />
        <MetricCard
          label="Projected Readiness"
          value={`${fp.projectedReadiness}%`}
          detail="by EUDR deadline"
          tone={deadlineOk ? "light" : "dark"}
        />
        <MetricCard
          label="Days to Deadline"
          value={fp.daysRemaining.toString()}
          detail={eudrStatus.countdownLabel}
        />
        <MetricCard
          label="Weekly Improvement"
          value={`+${fp.weeklyImprovementRate}%`}
          detail="readiness per week"
        />
      </div>

      {/* Deadline prediction banner */}
      <div
        className={`mb-6 flex items-start gap-4 rounded-xl border p-5 ${
          deadlineOk
            ? "border-green-200 bg-green-50"
            : "border-red-200 bg-red-50"
        }`}
      >
        {deadlineOk ? (
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-green-600" />
        ) : (
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-red-600" />
        )}
        <div className="flex-1">
          <p className={`text-sm font-semibold ${deadlineOk ? "text-green-900" : "text-red-900"}`}>
            {deadlineOk
              ? "On track to meet the EUDR December 2026 deadline"
              : "At risk of missing the EUDR December 2026 deadline"}
          </p>
          <p className={`mt-0.5 text-sm ${deadlineOk ? "text-green-700" : "text-red-700"}`}>
            {healthReport.weeklyProgress}
          </p>
          {!deadlineOk && fp.weeksNeeded && (
            <p className="mt-1 text-sm font-medium text-red-800">
              At current pace: {fp.projectedReadiness}% readiness by deadline · Need {fp.weeksNeeded} more weeks.
            </p>
          )}
        </div>
      </div>

      {/* Priority actions */}
      {healthReport.priority1Actions.length > 0 && (
        <div className="mb-8 rounded-xl border border-orange-200 bg-orange-50 p-5">
          <p className="mb-2 text-sm font-semibold text-orange-900">Priority actions required:</p>
          <ul className="space-y-1">
            {healthReport.priority1Actions.map((action, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-orange-800">
                <span className="mt-0.5 font-bold text-orange-500">{i + 1}.</span>
                {action}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* EUDR milestone timeline */}
      <div className="mb-8">
        <h2 className="mb-3 text-sm font-semibold text-zinc-900">EUDR Compliance Milestones</h2>
        <div className="flex flex-wrap gap-2">
          {eudrStatus.milestones.map((m) => (
            <div
              key={m.date}
              className={`rounded-lg border px-3 py-2 text-xs ${
                m.passed
                  ? "border-zinc-200 bg-zinc-50 text-zinc-400 line-through"
                  : "border-green-200 bg-green-50 text-green-800"
              }`}
            >
              <span className="font-medium">{m.label}</span>
              <span className="ml-1.5 text-zinc-400">{m.date}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Supplier risk rankings */}
        <div className="lg:col-span-2">
          <h2 className="mb-4 text-base font-semibold text-zinc-900">Supplier Risk Rankings</h2>
          <div className="space-y-3">
            {risk.supplierAssessments
              .sort((a, b) => b.score - a.score)
              .slice(0, 12)
              .map((assessment) => (
                <div
                  key={assessment.supplierId}
                  className="flex items-center gap-4 rounded-xl border border-zinc-100 bg-white p-4 shadow-sm"
                >
                  <div className="w-32 shrink-0">
                    <p className="truncate text-sm font-medium text-zinc-900">{assessment.supplierName}</p>
                    <span
                      className={`mt-0.5 inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${TIER_COLOR[assessment.tier] ?? TIER_COLOR.Minimal}`}
                    >
                      {assessment.tier}
                    </span>
                  </div>
                  <div className="flex-1">
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-zinc-400">Risk score</span>
                      <span className="font-bold text-zinc-700">{assessment.score}/100</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                      <div
                        className={`h-full rounded-full ${TIER_BAR[assessment.tier] ?? TIER_BAR.Minimal}`}
                        style={{ width: `${assessment.score}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-zinc-500 line-clamp-1">{assessment.recommendation}</p>
                  </div>
                  <Link
                    href={`/suppliers/${assessment.supplierId}`}
                    className="shrink-0 text-zinc-400 hover:text-green-700"
                  >
                    <ArrowUpRight className="size-4" />
                  </Link>
                </div>
              ))}
          </div>
        </div>

        {/* Right column */}
        <div className="space-y-6">
          {/* Health breakdown */}
          <div>
            <h2 className="mb-3 text-base font-semibold text-zinc-900">Health Breakdown</h2>
            <div className="rounded-xl border border-zinc-100 bg-white p-4 shadow-sm">
              {Object.entries(healthReport.breakdown).map(([key, value]) => (
                <div key={key} className="mb-3 last:mb-0">
                  <div className="flex items-center justify-between text-xs">
                    <span className="capitalize text-zinc-500">{key.replace(/([A-Z])/g, " $1").trim()}</span>
                    <span className="font-bold text-zinc-700">{value}%</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                    <div
                      className={`h-full rounded-full ${value >= 80 ? "bg-green-500" : value >= 60 ? "bg-yellow-400" : "bg-red-400"}`}
                      style={{ width: `${value}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
          {/* Top risk factors */}
          <div>
            <h2 className="mb-4 text-base font-semibold text-zinc-900">Top Risk Factors</h2>
            <div className="space-y-2">
              {risk.topRisks.map((factor) => (
                <div
                  key={factor.name}
                  className="rounded-lg border border-zinc-100 bg-white p-3 shadow-sm"
                >
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-zinc-800">{factor.name}</span>
                    <span className="text-xs font-bold text-orange-700">+{factor.contribution} pts avg</span>
                  </div>
                  <p className="mt-0.5 text-xs text-zinc-400">{factor.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Critical path */}
          {risk.criticalPathSuppliers.length > 0 && (
            <div>
              <h2 className="mb-3 text-base font-semibold text-zinc-900">Critical Path</h2>
              <p className="mb-3 text-xs text-zinc-400">
                These suppliers are blocking your overall workspace readiness score.
              </p>
              <div className="space-y-2">
                {risk.criticalPathSuppliers.map((s) => (
                  <Link
                    key={s.id}
                    href={`/suppliers/${s.id}`}
                    className="flex items-center justify-between rounded-lg border border-zinc-100 bg-white p-3 shadow-sm hover:border-green-200 hover:bg-green-50/50"
                  >
                    <div>
                      <p className="text-sm font-medium text-zinc-800">{s.name}</p>
                      <p className="text-xs text-zinc-400">Score: {s.score}/100</p>
                    </div>
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${TIER_COLOR[s.tier] ?? TIER_COLOR.Minimal}`}
                    >
                      {s.tier}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Last updated */}
          <p className="text-[11px] text-zinc-400">
            Analysis generated {formatDateTime(risk.generatedAt)}
          </p>
        </div>
      </div>

      {/* Risk intelligence field */}
      {data.suppliers.length > 0 && (
        <div className="mt-10">
          <h2 className="mb-2 text-base font-semibold text-zinc-900">Risk Intelligence Field</h2>
          <p className="mb-4 text-sm text-zinc-400">
            Live risk environment — every supplier is positioned by executive attention (act now / next / can wait)
            and risk magnitude. Ripples show escalating origins; links connect suppliers that share a risk driver.
          </p>
          <RiskIntelligenceField
            nodes={riskFieldNodes}
            forecast={riskForecast}
            overallScore={risk.overallScore}
            overallTier={risk.overallTier}
            highRiskCount={data.suppliers.filter((s) => s.risk === "High" || s.risk === "Critical").length}
          />
        </div>
      )}

      {/* DDS Readiness Section */}
      <div className="mt-10">        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-zinc-900">DDS Submission Readiness</h2>
            <p className="text-sm text-zinc-400">
              {ddsReadiness.ready.length} of {data.metrics.supplierCount} suppliers ready for Due Diligence Statement
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-1.5">
              <span className="text-sm font-bold text-green-700">{ddsReadiness.ready.length} Ready</span>
            </div>
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5">
              <span className="text-sm font-bold text-red-700">{ddsReadiness.notReady.length} Not Ready</span>
            </div>
          </div>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          {/* Not Ready — prioritised */}
          <div>
            <h3 className="mb-3 text-sm font-semibold text-red-700">Blocking issues</h3>
            <div className="space-y-2">
              {ddsReadiness.notReady.slice(0, 8).map((assessment) => (
                <div
                  key={assessment.supplierId}
                  className="rounded-xl border border-red-100 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-zinc-900">{assessment.supplierName}</p>
                      <p className="text-xs text-zinc-400">{assessment.commodity} · {assessment.country}</p>
                    </div>
                    <div className="shrink-0 rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">
                      {assessment.readinessScore}%
                    </div>
                  </div>
                  <div className="mt-2 space-y-1">
                    {assessment.blockers.slice(0, 2).map((blocker, i) => (
                      <div key={i} className="flex items-start gap-1.5">
                        {blocker.severity === "critical" ? (
                          <XCircle className="mt-0.5 size-3 shrink-0 text-red-500" />
                        ) : (
                          <AlertCircle className="mt-0.5 size-3 shrink-0 text-orange-400" />
                        )}
                        <p className="text-xs text-zinc-500">{blocker.message}</p>
                      </div>
                    ))}
                    {assessment.blockers.length > 2 && (
                      <p className="text-[10px] text-zinc-400">+{assessment.blockers.length - 2} more issues</p>
                    )}
                  </div>
                  {assessment.estimatedGapDays && (
                    <p className="mt-2 text-[10px] font-medium text-orange-600">
                      Est. {assessment.estimatedGapDays} days to resolve
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Ready to submit */}
          <div>
            <h3 className="mb-3 text-sm font-semibold text-green-700">Ready for DDS submission</h3>
            {ddsReadiness.ready.length === 0 ? (
              <div className="rounded-xl border border-zinc-100 bg-zinc-50 p-8 text-center">
                <FileCheck2 className="mx-auto mb-2 size-8 text-zinc-300" />
                <p className="text-sm text-zinc-400">No suppliers are DDS-ready yet.</p>
                <p className="mt-1 text-xs text-zinc-400">
                  Upload evidence documents and map production plots to unlock DDS generation.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {ddsReadiness.ready.map((assessment) => (
                  <Link
                    key={assessment.supplierId}
                    href={`/suppliers/${assessment.supplierId}`}
                    className="flex items-center gap-3 rounded-xl border border-green-100 bg-white p-4 shadow-sm hover:border-green-300 hover:bg-green-50/50"
                  >
                    <CheckCircle2 className="size-5 shrink-0 text-green-500" />
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-900">{assessment.supplierName}</p>
                      <p className="text-xs text-zinc-400">{assessment.commodity} · {assessment.country}</p>
                    </div>
                    <span className="shrink-0 text-xs font-bold text-green-700">{assessment.readinessScore}%</span>
                    <ArrowUpRight className="size-4 shrink-0 text-zinc-300" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
