/**
 * Supplier Intelligence Panel — renders the composed supplier scores, risk factors,
 * evidence intelligence summary, recommendations, and timeline. Server component;
 * all values come from the deterministic engine over real supplier data.
 */
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ShieldAlert, TrendingDown, TrendingUp } from "lucide-react";
import type { SupplierIntelligence } from "@/lib/supplier-intelligence";

const GRADE_TONE: Record<string, string> = {
  A: "text-green-700", B: "text-green-700", C: "text-yellow-700", D: "text-orange-700", F: "text-red-700",
};
const IMPACT_TONE: Record<string, string> = {
  high: "bg-red-50 text-red-700 border-red-200",
  medium: "bg-amber-50 text-amber-700 border-amber-200",
  low: "bg-zinc-50 text-zinc-600 border-zinc-200",
};

function ScoreBar({ label, value, invert = false }: { label: string; value: number; invert?: boolean }) {
  const good = invert ? value < 40 : value >= 70;
  const mid = invert ? value < 70 : value >= 50;
  const color = good ? "bg-green-600" : mid ? "bg-yellow-400" : "bg-red-500";
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="text-zinc-500">{label}</span>
        <span className="font-bold text-zinc-700">{value}{invert ? "/100 risk" : "%"}</span>
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

export function SupplierIntelligencePanel({ intel }: { intel: SupplierIntelligence }) {
  const { scores, evidence } = intel;
  return (
    <section className="mb-8 grid gap-6 lg:grid-cols-3">
      {/* Score column */}
      <div className="rounded-xl border border-zinc-100 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-zinc-900">Supplier intelligence</h2>
          <span className={`text-3xl font-black tracking-tighter ${GRADE_TONE[intel.healthGrade]}`}>{intel.healthGrade}</span>
        </div>
        <p className="mb-4 text-xs text-zinc-400">Composite health from real evidence, risk, and coverage data.</p>
        <div className="space-y-3">
          <ScoreBar label="Health" value={scores.health} />
          <ScoreBar label="Compliance" value={scores.compliance} />
          <ScoreBar label="Readiness (evidence)" value={scores.readiness} />
          <ScoreBar label="Risk" value={scores.risk} invert />
        </div>
        <div className="mt-4 flex items-center gap-2 border-t border-zinc-50 pt-3 text-xs">
          {scores.trend >= 0 ? (
            <TrendingUp className="size-4 text-green-600" />
          ) : (
            <TrendingDown className="size-4 text-red-600" />
          )}
          <span className="text-zinc-500">
            Trend {scores.trend >= 0 ? "+" : ""}{scores.trend} — recent activity vs. evidence decay
          </span>
        </div>
      </div>

      {/* Risk factors + evidence summary */}
      <div className="rounded-xl border border-zinc-100 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <ShieldAlert className="size-4 text-orange-600" />
          <h3 className="text-sm font-semibold text-zinc-900">Top risk factors · {intel.riskTier}</h3>
        </div>
        <div className="space-y-2">
          {intel.riskFactors.map((f) => (
            <div key={f.name} className="text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-zinc-700">{f.name}</span>
                <span className="font-bold text-orange-700">+{f.contribution}</span>
              </div>
              <p className="text-zinc-400">{f.description}</p>
            </div>
          ))}
          {intel.riskFactors.length === 0 && <p className="text-xs text-zinc-400">No material risk factors detected.</p>}
        </div>
        <div className="mt-4 border-t border-zinc-50 pt-3">
          <p className="text-[11px] font-black uppercase tracking-widest text-zinc-400">Evidence quality</p>
          <p className="mt-1 text-sm text-zinc-700">
            {evidence.summary.documentCount} document(s) · avg {evidence.summary.averageOverall}/100
            {evidence.summary.expiredCount > 0 && (
              <span className="ml-1 text-red-600">· {evidence.summary.expiredCount} expired</span>
            )}
          </p>
          <div className="mt-2 flex flex-wrap gap-2 text-[10px]">
            <span className="rounded-full bg-green-50 px-2 py-0.5 text-green-700">{evidence.summary.distribution.excellent} excellent</span>
            <span className="rounded-full bg-zinc-50 px-2 py-0.5 text-zinc-600">{evidence.summary.distribution.good} good</span>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-700">{evidence.summary.distribution.needsImprovement} needs work</span>
            <span className="rounded-full bg-red-50 px-2 py-0.5 text-red-700">{evidence.summary.distribution.poor} poor</span>
          </div>
        </div>
      </div>

      {/* Recommendations */}
      <div className="rounded-xl border border-zinc-100 bg-white p-5 shadow-sm">
        <h3 className="mb-3 text-sm font-semibold text-zinc-900">Recommended actions</h3>
        <ol className="space-y-2">
          {intel.recommendations.map((r, i) => (
            <li key={i} className="rounded-lg border border-zinc-100 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-800">{r.title}</span>
                <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${IMPACT_TONE[r.impact]}`}>{r.impact}</span>
              </div>
              <p className="mt-0.5 text-[11px] text-zinc-500">{r.detail}</p>
            </li>
          ))}
        </ol>
        {evidence.summary.topFindings.length > 0 && (
          <div className="mt-4 border-t border-zinc-50 pt-3">
            <p className="text-[11px] font-black uppercase tracking-widest text-zinc-400">Evidence findings</p>
            <ul className="mt-2 space-y-1.5">
              {evidence.summary.topFindings.slice(0, 3).map((f, i) => (
                <li key={i} className="flex items-start gap-1.5 text-[11px] text-zinc-600">
                  {f.severity === "critical" ? (
                    <AlertTriangle className="mt-0.5 size-3 shrink-0 text-red-500" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 size-3 shrink-0 text-zinc-300" />
                  )}
                  <span>{f.message}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <Link href="/risk" className="mt-4 inline-block text-xs font-medium text-green-700 hover:text-green-800">
          Open full risk intelligence →
        </Link>
      </div>
    </section>
  );
}
