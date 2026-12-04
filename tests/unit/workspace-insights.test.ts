import { describe, expect, it } from "vitest";
import { buildWorkspaceInsights } from "../../lib/workspace-insights";
import { buildExecutiveBrief } from "../../lib/executive-briefing";
import type { WorkspaceData } from "../../lib/workspace-data";

const NOW = new Date("2026-06-23T00:00:00.000Z");

import { makeWorkspaceData as makeData } from "./fixtures/workspace";

function populated(): WorkspaceData {
  return makeData({
    suppliers: [
      { id: "s1", name: "Riverbend", country: "Brazil", commodity: "Coffee", status: "Invited", risk: "High", plots: 0, evidence: 10, lastUpdate: "", createdAt: "", updatedAt: "" },
      { id: "s2", name: "Highland", country: "Colombia", commodity: "Coffee", status: "Evidence ready", risk: "Low", plots: 3, evidence: 90, lastUpdate: "", createdAt: "", updatedAt: "" },
    ],
    plots: [{ id: "p1", supplierId: "s2", supplier: "Highland", crop: "Coffee", latitude: 1, longitude: 1, hectares: 10, deforestationRisk: "Low", evidence: "Validated", createdAt: "", updatedAt: "" }],
    documents: [
      { id: "d1", title: "FSC", type: "Certification", supplier: "Highland", supplierId: "s2", status: "Validated", confidence: 95, missing: [], expiresAt: "2027-06-01", createdAt: "2026-05-01", updatedAt: "2026-05-01" },
      { id: "d2", title: "Old cert", type: "Certification", supplier: "Riverbend", supplierId: "s1", status: "Uploaded", confidence: 30, missing: ["issuer"], expiresAt: "2026-02-01", createdAt: "2025-02-01", updatedAt: "2025-02-01" },
    ],
    metrics: { supplierCount: 2, plotCount: 1, documentCount: 2, evidenceAverage: 50, workspaceReadiness: 48, auditPackCount: 0, mappedHectares: 10 },
  });
}

describe("buildWorkspaceInsights", () => {
  it("aggregates readiness, risk, evidence, suppliers, dds, forecast, and actions", () => {
    const insights = buildWorkspaceInsights(populated(), NOW);
    expect(insights.readiness.score).toBe(48);
    expect(insights.suppliers.total).toBe(2);
    expect(insights.suppliers.spotlight.length).toBeGreaterThan(0);
    expect(insights.evidence.documentCount).toBe(2);
    expect(insights.evidence.expiredCount).toBe(1); // d2 expired
    expect(insights.forecast.readiness.length).toBe(4);
    expect(insights.nextBestActions.length).toBeGreaterThan(0);
    expect(insights.executive.headline).toMatch(/48% readiness/);
  });

  it("produces an empty-but-valid shape for a new workspace", () => {
    const insights = buildWorkspaceInsights(makeData(), NOW);
    expect(insights.readiness.score).toBe(0);
    expect(insights.suppliers.total).toBe(0);
    expect(insights.forecast.readiness.length).toBe(4);
  });
});

describe("buildExecutiveBrief", () => {
  it("builds a board brief with recommendations from real insights", () => {
    const insights = buildWorkspaceInsights(populated(), NOW);
    const brief = buildExecutiveBrief("board", insights, NOW);
    expect(brief.title).toBe("Board Compliance Brief");
    expect(brief.summary).toContain("readiness");
    expect(brief.sections.some((s) => s.heading === "Board recommendations")).toBe(true);
    expect(brief.sections.some((s) => s.heading === "Forecast")).toBe(true);
  });

  it("weekly brief is concise and action-focused", () => {
    const insights = buildWorkspaceInsights(populated(), NOW);
    const brief = buildExecutiveBrief("weekly", insights, NOW);
    expect(brief.sections.some((s) => s.heading === "Recommended actions")).toBe(true);
  });

  it("every brief type returns sections", () => {
    const insights = buildWorkspaceInsights(populated(), NOW);
    for (const t of ["weekly", "monthly", "quarterly", "board", "investor", "compliance"] as const) {
      const brief = buildExecutiveBrief(t, insights, NOW);
      expect(brief.sections.length).toBeGreaterThan(0);
    }
  });
});
