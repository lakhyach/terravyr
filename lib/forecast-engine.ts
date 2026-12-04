/**
 * Forecast Engine (V8 Phase 3) — DETERMINISTIC compliance projections.
 *
 * Projects readiness/compliance/DDS/evidence/risk forward over 30/60/90/180 days
 * using real inputs only: current readiness, the measured weekly improvement rate
 * (from the risk model's trend analysis), the evidence-expiry schedule, and the
 * projected gain of the recommended actions. No random/AI estimates — every number
 * is a closed-form projection a reader can reproduce by hand.
 */

export type ForecastHorizon = 30 | 60 | 90 | 180;

export type ReadinessProjection = {
  horizonDays: ForecastHorizon;
  doNothing: number;          // current state minus expiry decay, no new work
  currentPace: number;        // current weekly improvement rate continues
  recommendedActions: number; // current state + projected gain of recommended actions
};

export type ForecastInput = {
  currentReadiness: number;       // 0-100
  weeklyImprovementRate: number;  // pp/week (from analyseWorkspaceRisk.failurePrediction)
  daysToDeadline: number;
  documentCount: number;
  /** ISO dates (or Date) of evidence expiries, used to model decay per horizon. */
  evidenceExpiries: Array<Date | string>;
  /** Sum of projected readiness gains from the recommended next-best-actions. */
  recommendedActionGain: number;
  supplierCount: number;
  ddsReadyCount: number;
  now?: Date;
};

export type WorkspaceForecast = {
  generatedAt: string;
  currentReadiness: number;
  weeklyImprovementRate: number;
  daysToDeadline: number;
  projectedReadinessAtDeadline: number;
  willMeetDeadline: boolean;
  readiness: ReadinessProjection[];
  /** Count of evidence documents expiring within each horizon. */
  evidenceExpiringByHorizon: Record<ForecastHorizon, number>;
  /** DDS-ready supplier count projected on current pace per horizon. */
  ddsReadyByHorizon: Record<ForecastHorizon, number>;
  narrative: {
    doNothing: string;
    currentPace: string;
    recommended: string;
  };
};

const HORIZONS: ForecastHorizon[] = [30, 60, 90, 180];
const TARGET_READINESS = 95;

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

function toTime(value: Date | string): number {
  const d = value instanceof Date ? value : new Date(value);
  return d.getTime();
}

/**
 * Expiry decay: each document expiring within the horizon erodes readiness in
 * proportion to its weight in the evidence base (1 doc / documentCount of the
 * evidence contribution, which is ~40% of the readiness formula).
 */
function expiryDecay(expiringCount: number, documentCount: number): number {
  if (documentCount <= 0) return 0;
  const evidenceWeight = 40; // evidence coverage ~= 40% of readiness composite
  return (expiringCount / documentCount) * evidenceWeight;
}

export function buildForecast(input: ForecastInput): WorkspaceForecast {
  const now = input.now ?? new Date();
  const {
    currentReadiness,
    weeklyImprovementRate,
    daysToDeadline,
    documentCount,
    recommendedActionGain,
    supplierCount,
    ddsReadyCount,
  } = input;

  const expiryTimes = input.evidenceExpiries
    .map(toTime)
    .filter((t) => Number.isFinite(t) && t > now.getTime());

  const evidenceExpiringByHorizon = {} as Record<ForecastHorizon, number>;
  const ddsReadyByHorizon = {} as Record<ForecastHorizon, number>;
  const readiness: ReadinessProjection[] = [];

  for (const horizon of HORIZONS) {
    const horizonEnd = now.getTime() + horizon * 24 * 60 * 60 * 1000;
    const expiring = expiryTimes.filter((t) => t <= horizonEnd).length;
    evidenceExpiringByHorizon[horizon] = expiring;

    const decay = expiryDecay(expiring, documentCount);
    const paceGain = weeklyImprovementRate * (horizon / 7);

    const doNothing = clamp(currentReadiness - decay);
    const currentPace = clamp(currentReadiness + paceGain - decay);
    // Recommended actions are assumed actioned within ~the first 60 days; their gain
    // is realized once, then current pace continues.
    const recommendedActions = clamp(currentReadiness + recommendedActionGain + paceGain - decay);

    readiness.push({ horizonDays: horizon, doNothing, currentPace, recommendedActions });

    // DDS-ready projection: more suppliers cross the threshold as readiness rises.
    const readinessLift = currentPace - currentReadiness;
    const projectedNewlyReady = supplierCount > 0
      ? Math.round((Math.max(0, readinessLift) / 100) * supplierCount * 0.5)
      : 0;
    ddsReadyByHorizon[horizon] = Math.min(supplierCount, ddsReadyCount + projectedNewlyReady);
  }

  const projectedReadinessAtDeadline = clamp(
    currentReadiness + weeklyImprovementRate * (daysToDeadline / 7),
  );
  const willMeetDeadline = projectedReadinessAtDeadline >= TARGET_READINESS;

  const at90 = readiness.find((r) => r.horizonDays === 90)!;
  const decay90 = currentReadiness - at90.doNothing;

  return {
    generatedAt: now.toISOString(),
    currentReadiness,
    weeklyImprovementRate,
    daysToDeadline,
    projectedReadinessAtDeadline,
    willMeetDeadline,
    readiness,
    evidenceExpiringByHorizon,
    ddsReadyByHorizon,
    narrative: {
      doNothing:
        decay90 > 0
          ? `Taking no action, readiness drifts to ${at90.doNothing}% within 90 days as ${evidenceExpiringByHorizon[90]} document(s) expire.`
          : `Taking no action, readiness holds near ${at90.doNothing}% over 90 days (no expiring evidence in window).`,
      currentPace:
        weeklyImprovementRate > 0
          ? `At the current pace of +${weeklyImprovementRate}%/week, readiness reaches ${at90.currentPace}% in 90 days and ${projectedReadinessAtDeadline}% by the EUDR deadline.`
          : `There is no measurable improvement pace yet — readiness stays near ${at90.currentPace}% in 90 days unless action is taken.`,
      recommended: `Completing the recommended actions projects ${at90.recommendedActions}% readiness within 90 days${
        at90.recommendedActions >= TARGET_READINESS ? " — meeting the EUDR target." : "."
      }`,
    },
  };
}
