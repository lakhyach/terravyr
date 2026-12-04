import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  FileText,
  Gauge,
  Lightbulb,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { AppShell, MetricCard, PageHeader } from "@/components/saas/AppShell";
import { ForecastCenter } from "@/components/saas/executive/ForecastCenter";
import { ExecutiveFocusMode } from "@/components/saas/executive/ExecutiveFocusMode";
import { requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";
import { buildWorkspaceInsights } from "@/lib/workspace-insights";
import { humanizeAction, formatDateTime } from "@/lib/labels";

export const metadata: Metadata = {
  title: "Executive Command Center",
  description: "Executive-grade compliance intelligence: readiness, risk, forecast, and decision support from live workspace data.",
  robots: { index: false, follow: false },
};

const GRADE_TONE: Record<string, string> = {
  A: "text-green-700", B: "text-green-700", C: "text-yellow-700", D: "text-orange-700", F: "text-red-700",
};
const IMPACT_TONE: Record<string, string> = {
  high: "bg-red-50 text-red-700 border-red-200",
  medium: "bg-amber-50 text-amber-700 border-amber-200",
  low: "bg-zinc-50 text-zinc-600 border-zinc-200",
};

export default async function ExecutivePage() {
  const user = await requireUser();
  const data = await getWorkspaceData(user.workspaceId);
  const insights = buildWorkspaceInsights(data);
  const { readiness, risk, evidence, suppliers, dds, forecast, nextBestActions, executive } = insights;

  // Executive narrative — a leadership briefing composed deterministically from the
  // insight layer (what changed / why it matters / business impact / recommended move).
  const horizons = forecast.readiness;
  const mitigated = horizons[horizons.length - 1]?.recommendedActions ?? forecast.projectedReadinessAtDeadline;
  const topMove = nextBestActions[0];
  const narrative = {
    whatChanged: `On the current pace, workspace readiness tracks from ${readiness.score}% today to ~${forecast.projectedReadinessAtDeadline}% by the EUDR deadline (${forecast.weeklyImprovementRate}%/week). Completing the recommended actions projects ~${mitigated}%.`,
    whyItMatters: `${readiness.daysToDeadline} days remain. ${risk.highRiskCount} high-risk supplier(s)${evidence.expiredCount > 0 ? ` and ${evidence.expiredCount} expired document(s)` : ""} are the primary drag${executive.topRisks[0] ? ` — led by ${executive.topRisks[0].label.toLowerCase()}` : ""}.`,
    businessImpact: `${dds.ready}/${suppliers.total} supplier(s) are DDS-ready (avg ${dds.totalScore}%). Closing the gap protects EU market access and avoids EUDR penalties of up to 4% of annual turnover.`,
    recommendedAction: topMove ? `${topMove.title}${topMove.estimatedReadinessGain > 0 ? ` (~+${topMove.estimatedReadinessGain}% readiness)` : ""} — ${topMove.cta}.` : "Maintain evidence currency; no high-impact gaps remain.",
  };

  const focusSummary = {
    workspaceName: user.workspaceName,
    readiness: readiness.score,
    grade: readiness.grade,
    daysToDeadline: readiness.daysToDeadline,
    riskScore: risk.overallScore,
    riskTier: risk.overallTier,
    highRiskCount: risk.highRiskCount,
    projected: forecast.projectedReadinessAtDeadline,
    mitigated,
    willMeet: forecast.willMeetDeadline,
    ddsReady: dds.ready,
    ddsTotal: suppliers.total,
    criticalActions: nextBestActions.slice(0, 3).map((a) => ({ title: a.title, impact: a.impact, gain: a.estimatedReadinessGain })),
  };

  // Intelligence feed — real workspace events synthesised from live records + insight outputs.
  const feed: Array<{ kind: string; tone: string; text: string; time: string }> = [
    ...data.activity.slice(0, 10).map((a) => ({
      kind: "Activity", tone: "zinc", text: `${humanizeAction(a.action)} · ${a.target || a.object}`, time: a.time,
    })),
    ...evidence.topFindings.slice(0, 3).map((f) => ({
      kind: "Evidence", tone: f.severity === "critical" ? "red" : "amber", text: f.message, time: insights.generatedAt,
    })),
    ...risk.criticalPath.slice(0, 3).map((s) => ({
      kind: "Risk", tone: "orange", text: `${s.name} on critical path (risk ${s.score}/100, ${s.tier})`, time: insights.generatedAt,
    })),
  ]
    .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
    .slice(0, 12);

  const feedTone: Record<string, string> = {
    red: "bg-red-500", orange: "bg-orange-500", amber: "bg-amber-400", zinc: "bg-zinc-300",
  };

  return (
    <AppShell active="/executive" signalModel={data.workspaceSignalModel}>
      <PageHeader
        eyebrow="Executive Command Center"
        title="Your compliance program at a glance."
        copy="Readiness, risk posture, forecast confidence, and the highest-value next moves — all computed live from your workspace."
        action={
          <div className="flex flex-wrap gap-2">
            <ExecutiveFocusMode summary={focusSummary} />
            <Link href="/executive/briefs" className="flex items-center gap-1.5 rounded-full bg-green-900 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-white transition hover:-translate-y-0.5">
              <FileText className="size-4" /> Executive briefs
            </Link>
            <Link href="/copilot" className="flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-4 py-2.5 text-xs font-black uppercase tracking-wider text-zinc-700 transition hover:-translate-y-0.5">
              <Sparkles className="size-4" /> Ask Copilot
            </Link>
          </div>
        }
      />

      {/* Executive headline */}
      <div className="mb-6 rounded-2xl border border-green-900 bg-green-950 p-6 text-white">
        <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-green-300/70">
          <Gauge className="size-4" /> Executive overview
        </div>
        <p className="mt-3 max-w-4xl text-lg font-medium leading-relaxed text-green-50">{executive.headline}</p>
      </div>

      {/* Executive narrative — leadership briefing from the insight layer */}
      <div className="mb-8 grid gap-px overflow-hidden rounded-2xl border border-zinc-200/70 bg-zinc-200/70 shadow-sm md:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "What changed", body: narrative.whatChanged },
          { label: "Why it matters", body: narrative.whyItMatters },
          { label: "Business impact", body: narrative.businessImpact },
          { label: "Recommended action", body: narrative.recommendedAction },
        ].map((b) => (
          <div key={b.label} className="bg-white/90 p-5">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-green-700">{b.label}</p>
            <p className="mt-2 text-sm leading-relaxed text-zinc-700">{b.body}</p>
          </div>
        ))}
      </div>

      {/* Overview metrics */}
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <MetricCard label="Workspace readiness" value={`${readiness.score}%`} detail={`Grade ${readiness.grade} · ${readiness.daysToDeadline}d to deadline`} tone="dark" href="/risk" />
        <MetricCard label="Compliance avg" value={`${readiness.evidenceAverage}%`} detail="Evidence completion across suppliers" href="/evidence" />
        <MetricCard label="DDS ready" value={`${dds.ready}/${suppliers.total}`} detail={`Avg DDS readiness ${dds.totalScore}%`} href="/dds" />
        <MetricCard label="Risk posture" value={`${risk.overallScore}/100`} detail={`${risk.overallTier} · ${risk.highRiskCount} high-risk`} href="/risk" />
        <MetricCard label="Forecast @ deadline" value={`${forecast.projectedReadinessAtDeadline}%`} detail={forecast.willMeetDeadline ? "On track" : "At risk"} tone={forecast.willMeetDeadline ? "light" : "dark"} />
        <MetricCard label="Evidence quality" value={`${evidence.averageOverall}/100`} detail={`${evidence.documentCount} docs · ${evidence.expiredCount} expired`} href="/evidence" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Top risks */}
        <section className="rounded-2xl border border-zinc-200/70 bg-white/80 p-6 shadow-sm backdrop-blur">
          <div className="mb-4 flex items-center gap-2">
            <ShieldAlert className="size-4 text-orange-600" />
            <h2 className="text-base font-semibold text-zinc-900">Top risks</h2>
          </div>
          <div className="space-y-3">
            {executive.topRisks.length === 0 && <p className="text-sm text-zinc-400">No material risks detected.</p>}
            {executive.topRisks.map((r, i) => (
              <div key={i} className="rounded-xl border border-zinc-100 p-3">
                <p className="text-sm font-semibold text-zinc-800">{r.label}</p>
                <p className="mt-0.5 text-xs text-zinc-500">{r.detail}</p>
              </div>
            ))}
            {risk.criticalPath.length > 0 && (
              <div className="mt-2 rounded-xl border border-orange-100 bg-orange-50/60 p-3">
                <p className="text-[11px] font-black uppercase tracking-widest text-orange-700">Critical path</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {risk.criticalPath.map((s) => (
                    <Link key={s.id} href={`/suppliers/${s.id}`} className="rounded-full border border-orange-200 bg-white px-2.5 py-1 text-xs font-medium text-orange-800 hover:bg-orange-100">
                      {s.name} · {s.score}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Top opportunities */}
        <section className="rounded-2xl border border-zinc-200/70 bg-white/80 p-6 shadow-sm backdrop-blur">
          <div className="mb-4 flex items-center gap-2">
            <Lightbulb className="size-4 text-emerald-600" />
            <h2 className="text-base font-semibold text-zinc-900">Top opportunities</h2>
          </div>
          <div className="space-y-3">
            {executive.topOpportunities.length === 0 && <p className="text-sm text-zinc-400">No outstanding high-impact actions.</p>}
            {executive.topOpportunities.map((o, i) => (
              <div key={i} className="rounded-xl border border-zinc-100 p-3">
                <p className="text-sm font-semibold text-zinc-800">{o.label}</p>
                <p className="mt-0.5 text-xs text-zinc-500">{o.detail}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Forecast center */}
      <div className="mt-6">
        <ForecastCenter forecast={forecast} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        {/* Next best actions */}
        <section className="rounded-2xl border border-zinc-200/70 bg-white/80 p-6 shadow-sm backdrop-blur lg:col-span-3">
          <h2 className="mb-4 text-base font-semibold text-zinc-900">Recommended next moves</h2>
          <ol className="grid gap-3">
            {nextBestActions.map((a, i) => (
              <li key={a.id}>
                <Link href={a.href} className="group flex items-center gap-4 rounded-xl border border-zinc-100 p-3.5 transition hover:border-green-200 hover:bg-green-50/40">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-green-900 text-xs font-bold text-white">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-zinc-900">{a.title}</p>
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${IMPACT_TONE[a.impact]}`}>{a.impact}</span>
                      {a.estimatedReadinessGain > 0 && (
                        <span className="rounded border border-green-200 bg-green-50 px-1.5 py-0.5 text-[10px] font-semibold text-green-700">+{a.estimatedReadinessGain}%</span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-zinc-500">{a.description}</p>
                  </div>
                  <ArrowUpRight className="size-4 shrink-0 text-zinc-300 group-hover:text-green-700" />
                </Link>
              </li>
            ))}
            {nextBestActions.length === 0 && (
              <li className="flex items-center gap-2 rounded-xl border border-green-100 bg-green-50/60 p-3 text-sm text-green-800">
                <CheckCircle2 className="size-4" /> You&apos;re all caught up.
              </li>
            )}
          </ol>
        </section>

        {/* Intelligence feed */}
        <section className="rounded-2xl border border-zinc-200/70 bg-white/80 p-6 shadow-sm backdrop-blur lg:col-span-2">
          <h2 className="mb-4 text-base font-semibold text-zinc-900">Intelligence feed</h2>
          <ul className="space-y-3">
            {feed.map((e, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className={`mt-1.5 size-2 shrink-0 rounded-full ${feedTone[e.tone] ?? "bg-zinc-300"}`} />
                <div className="min-w-0">
                  <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">{e.kind}</p>
                  <p className="truncate text-sm text-zinc-700">{e.text}</p>
                </div>
              </li>
            ))}
            {feed.length === 0 && (
              <li className="flex items-center gap-2 text-sm text-zinc-400">
                <AlertTriangle className="size-4" /> No workspace events yet.
              </li>
            )}
          </ul>
        </section>
      </div>

      {/* Supplier intelligence spotlight */}
      {suppliers.spotlight.length > 0 && (
        <section className="mt-6 rounded-2xl border border-zinc-200/70 bg-white/80 p-6 shadow-sm backdrop-blur">
          <h2 className="mb-4 text-base font-semibold text-zinc-900">Supplier intelligence spotlight</h2>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {suppliers.spotlight.map((s) => (
              <Link key={s.supplierId} href={`/suppliers/${s.supplierId}`} className="rounded-xl border border-zinc-100 p-4 transition hover:border-green-200 hover:bg-green-50/30">
                <div className="flex items-center justify-between">
                  <p className="truncate text-sm font-semibold text-zinc-900">{s.supplierName}</p>
                  <span className={`text-lg font-black ${GRADE_TONE[s.healthGrade]}`}>{s.healthGrade}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
                  <span>Health {s.scores.health}</span>
                  <span>Risk {s.scores.risk}</span>
                  <span>Readiness {s.scores.readiness}%</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <p className="mt-6 text-[11px] text-zinc-400">
        Intelligence generated {formatDateTime(insights.generatedAt)} from live workspace data via the unified insight layer.
      </p>
    </AppShell>
  );
}
