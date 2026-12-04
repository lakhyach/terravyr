/**
 * Compliance Forecast Widget
 * Shows readiness projection and EUDR deadline prediction.
 * Server component — no client state needed.
 */

import { TrendingUp, TrendingDown, Target, Clock } from "lucide-react";

type Props = {
  currentReadiness: number;
  weeklyImprovementRate: number;
  daysRemaining: number;
};

const EUDR_DEADLINE_LABEL = "30 Dec 2026";
const TARGET_READINESS = 95;

export function ComplianceForecast({
  currentReadiness,
  weeklyImprovementRate,
  daysRemaining,
}: Props) {
  const projectedReadiness = Math.min(
    100,
    Math.round(currentReadiness + weeklyImprovementRate * (daysRemaining / 7))
  );
  const willMeetDeadline = projectedReadiness >= TARGET_READINESS;
  const gapToTarget = Math.max(0, TARGET_READINESS - currentReadiness);
  const weeksNeeded =
    weeklyImprovementRate > 0
      ? Math.ceil(gapToTarget / weeklyImprovementRate)
      : null;
  const weeksAvailable = Math.ceil(daysRemaining / 7);

  return (
    <div className={`rounded-xl border p-5 ${willMeetDeadline ? "border-green-200 bg-green-50" : "border-orange-200 bg-orange-50"}`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-black uppercase tracking-widest text-zinc-400">
            Compliance Forecast
          </p>
          <p className={`mt-1 text-2xl font-bold ${willMeetDeadline ? "text-green-900" : "text-orange-900"}`}>
            {projectedReadiness}%
          </p>
          <p className={`text-xs ${willMeetDeadline ? "text-green-700" : "text-orange-700"}`}>
            projected readiness by {EUDR_DEADLINE_LABEL}
          </p>
        </div>

        <div className={`flex size-10 items-center justify-center rounded-lg ${willMeetDeadline ? "bg-green-100" : "bg-orange-100"}`}>
          {willMeetDeadline ? (
            <TrendingUp className="size-5 text-green-700" />
          ) : (
            <TrendingDown className="size-5 text-orange-700" />
          )}
        </div>
      </div>

      {/* Progress bar to target */}
      <div className="mt-4">
        <div className="mb-1 flex justify-between text-[10px] text-zinc-500">
          <span>Current: {currentReadiness}%</span>
          <span>Target: {TARGET_READINESS}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-white/60">
          <div
            className={`h-full rounded-full transition-all ${willMeetDeadline ? "bg-green-600" : "bg-orange-500"}`}
            style={{ width: `${Math.min(100, (currentReadiness / TARGET_READINESS) * 100)}%` }}
          />
        </div>
      </div>

      {/* Status message */}
      <div className="mt-3 flex items-start gap-2">
        <Target className={`mt-0.5 size-3.5 shrink-0 ${willMeetDeadline ? "text-green-700" : "text-orange-700"}`} />
        <p className={`text-xs leading-relaxed ${willMeetDeadline ? "text-green-800" : "text-orange-800"}`}>
          {willMeetDeadline
            ? `At +${weeklyImprovementRate}%/week you'll reach ${projectedReadiness}% by deadline. You're on track.`
            : weeksNeeded
              ? `Need ${weeksNeeded} weeks to reach ${TARGET_READINESS}%, but only ${weeksAvailable} weeks remain. Accelerate uploads.`
              : "Improvement rate too low to forecast. Upload evidence documents to improve pace."}
        </p>
      </div>

      <div className="mt-3 flex items-center gap-1.5 text-[10px] text-zinc-400">
        <Clock className="size-3" />
        <span>{daysRemaining} days to {EUDR_DEADLINE_LABEL}</span>
      </div>
    </div>
  );
}
