import { describe, expect, it } from "vitest";
import { buildForecast } from "../../lib/forecast-engine";

const NOW = new Date("2026-06-23T00:00:00.000Z");

describe("buildForecast", () => {
  it("projects current-pace readiness deterministically across horizons", () => {
    const f = buildForecast({
      currentReadiness: 60,
      weeklyImprovementRate: 2,
      daysToDeadline: 190,
      documentCount: 10,
      evidenceExpiries: [],
      recommendedActionGain: 0,
      supplierCount: 12,
      ddsReadyCount: 2,
      now: NOW,
    });
    const at90 = f.readiness.find((p) => p.horizonDays === 90)!;
    // 60 + 2 * (90/7) ≈ 60 + 25.7 = ~86
    expect(at90.currentPace).toBeGreaterThanOrEqual(85);
    expect(at90.currentPace).toBeLessThanOrEqual(87);
    expect(at90.doNothing).toBe(60); // no expiry decay, no pace
  });

  it("models evidence-expiry decay in the do-nothing scenario", () => {
    const f = buildForecast({
      currentReadiness: 80,
      weeklyImprovementRate: 0,
      daysToDeadline: 190,
      documentCount: 4,
      evidenceExpiries: [new Date("2026-07-01"), new Date("2026-08-01")], // both within 90d
      recommendedActionGain: 0,
      supplierCount: 4,
      ddsReadyCount: 1,
      now: NOW,
    });
    const at90 = f.readiness.find((p) => p.horizonDays === 90)!;
    expect(f.evidenceExpiringByHorizon[90]).toBe(2);
    // 2 of 4 docs expiring → 50% of the 40-pt evidence weight = 20pt drag → 60.
    expect(at90.doNothing).toBeLessThan(80);
  });

  it("recommended-actions scenario exceeds do-nothing", () => {
    const f = buildForecast({
      currentReadiness: 50, weeklyImprovementRate: 1, daysToDeadline: 190,
      documentCount: 10, evidenceExpiries: [], recommendedActionGain: 12,
      supplierCount: 10, ddsReadyCount: 0, now: NOW,
    });
    const at90 = f.readiness.find((p) => p.horizonDays === 90)!;
    expect(at90.recommendedActions).toBeGreaterThan(at90.doNothing);
  });

  it("flags deadline risk when projected readiness is below target", () => {
    const f = buildForecast({
      currentReadiness: 30, weeklyImprovementRate: 0.5, daysToDeadline: 60,
      documentCount: 5, evidenceExpiries: [], recommendedActionGain: 0,
      supplierCount: 5, ddsReadyCount: 0, now: NOW,
    });
    expect(f.willMeetDeadline).toBe(false);
    expect(f.projectedReadinessAtDeadline).toBeLessThan(95);
  });
});
