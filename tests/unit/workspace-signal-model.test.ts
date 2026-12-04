import { describe, expect, it } from "vitest";
import { deriveWorkspaceSignalModel } from "../../lib/workspace-signal-model";

describe("deriveWorkspaceSignalModel", () => {
  it("returns a dormant signal model when the workspace has no records", () => {
    const signal = deriveWorkspaceSignalModel({
      readiness: 0,
      suppliers: [],
      plots: [],
      documents: [],
      reports: [],
      reviewPackets: [],
      aiJobs: [],
      auditLogs: [],
      now: new Date("2026-06-16T00:00:00.000Z"),
    });

    expect(signal).toMatchObject({
      readiness: 0,
      riskPressure: 0,
      corridorStability: 0,
      activityVelocity: 0,
      evidenceCoverage: 0,
      aiThroughput: 0,
      reviewVelocity: 0,
      exportVelocity: 0,
      supplierCount: 0,
      plotCount: 0,
      evidenceCount: 0,
      aiJobCount: 0,
      reviewCount: 0,
      auditPackCount: 0,
      exportCount: 0,
      signalTier: "dormant",
    });
  });

  it("derives live activity, AI, review, export, risk, and coverage signals from real records", () => {
    const now = new Date("2026-06-16T00:00:00.000Z");
    const signal = deriveWorkspaceSignalModel({
      readiness: 68,
      suppliers: [
        { evidencePct: 80, risk: "Low", createdAt: "2026-06-15T22:00:00.000Z", updatedAt: "2026-06-15T23:00:00.000Z" },
        { evidencePct: 40, risk: "High", createdAt: "2026-06-10T00:00:00.000Z", updatedAt: "2026-06-12T00:00:00.000Z" },
      ],
      plots: [
        { deforestationRisk: "Medium", evidenceStatus: "Boundary review", hectares: 10, createdAt: "2026-06-15T21:00:00.000Z", updatedAt: "2026-06-15T21:30:00.000Z" },
      ],
      documents: [
        { status: "EXTRACTED", confidence: 88, createdAt: "2026-06-15T21:10:00.000Z", updatedAt: "2026-06-15T21:40:00.000Z" },
        { status: "NEEDS_REVIEW", confidence: 52, createdAt: "2026-06-14T00:00:00.000Z", updatedAt: "2026-06-14T01:00:00.000Z" },
      ],
      reports: [
        { status: "generated", createdAt: "2026-06-15T20:00:00.000Z", exports: [{ createdAt: "2026-06-15T20:10:00.000Z" }] },
      ],
      reviewPackets: [
        { status: "active", reviewStatus: "pending", decision: null, createdAt: "2026-06-15T19:00:00.000Z", updatedAt: "2026-06-15T19:05:00.000Z" },
      ],
      aiJobs: [
        { status: "completed", confidence: 91, createdAt: "2026-06-15T18:00:00.000Z", updatedAt: "2026-06-15T18:05:00.000Z" },
        { status: "failed", confidence: null, createdAt: "2026-06-15T17:00:00.000Z", updatedAt: "2026-06-15T17:05:00.000Z" },
      ],
      auditLogs: [
        { action: "supplier.created", entity: "supplier", createdAt: "2026-06-15T23:30:00.000Z" },
        { action: "report.exported", entity: "report", createdAt: "2026-06-15T20:20:00.000Z" },
      ],
      now,
    });

    expect(signal.supplierCount).toBe(2);
    expect(signal.plotCount).toBe(1);
    expect(signal.evidenceCount).toBe(2);
    expect(signal.aiJobCount).toBe(2);
    expect(signal.reviewCount).toBe(1);
    expect(signal.auditPackCount).toBe(1);
    expect(signal.exportCount).toBe(1);
    expect(signal.readiness).toBe(68);
    expect(signal.riskPressure).toBeGreaterThan(0);
    expect(signal.evidenceCoverage).toBeGreaterThan(0);
    expect(signal.aiThroughput).toBeGreaterThan(0);
    expect(signal.reviewVelocity).toBeGreaterThan(0);
    expect(signal.exportVelocity).toBeGreaterThan(0);
    expect(signal.activityVelocity).toBeGreaterThan(0);
    expect(signal.signalTier).toBe("active");
  });

  it("clamps visual intensities to 0-100 and assigns high readiness tiers", () => {
    const signal = deriveWorkspaceSignalModel({
      readiness: 128,
      suppliers: [{ evidencePct: 160, risk: "High", createdAt: "2026-06-16T00:00:00.000Z", updatedAt: "2026-06-16T00:00:00.000Z" }],
      plots: [{ deforestationRisk: "High", evidenceStatus: "Missing", hectares: 5, createdAt: "2026-06-16T00:00:00.000Z", updatedAt: "2026-06-16T00:00:00.000Z" }],
      documents: [{ status: "REJECTED", confidence: 180, createdAt: "2026-06-16T00:00:00.000Z", updatedAt: "2026-06-16T00:00:00.000Z" }],
      reports: [{ status: "exported", createdAt: "2026-06-16T00:00:00.000Z", exports: [{ createdAt: "2026-06-16T00:00:00.000Z" }] }],
      reviewPackets: [{ status: "active", reviewStatus: "submitted", decision: "approved", createdAt: "2026-06-16T00:00:00.000Z", updatedAt: "2026-06-16T00:00:00.000Z" }],
      aiJobs: [{ status: "completed", confidence: 200, createdAt: "2026-06-16T00:00:00.000Z", updatedAt: "2026-06-16T00:00:00.000Z" }],
      auditLogs: [{ action: "everything.created", entity: "workspace", createdAt: "2026-06-16T00:00:00.000Z" }],
      now: new Date("2026-06-16T00:00:00.000Z"),
    });

    for (const value of [
      signal.readiness,
      signal.riskPressure,
      signal.corridorStability,
      signal.activityVelocity,
      signal.evidenceCoverage,
      signal.aiThroughput,
      signal.reviewVelocity,
      signal.exportVelocity,
    ]) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(100);
    }
    expect(signal.signalTier).toBe("illuminated");
  });
});
