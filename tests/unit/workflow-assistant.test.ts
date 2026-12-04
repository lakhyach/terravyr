import { describe, expect, it } from "vitest";
import { generateNextBestActions } from "../../lib/workflow-assistant";
import { makeWorkspaceData as makeData } from "./fixtures/workspace";

describe("generateNextBestActions", () => {
  it("returns a single onboarding action for an empty workspace", () => {
    const actions = generateNextBestActions({ data: makeData(), highRiskSupplierCount: 0 });
    expect(actions).toHaveLength(1);
    expect(actions[0].id).toBe("onboard-first-supplier");
  });

  it("prioritizes missing evidence and quantifies a formula-based readiness gain", () => {
    const data = makeData({
      suppliers: [
        { id: "s1", name: "A", country: "Brazil", commodity: "Coffee", status: "Invited", risk: "Medium", plots: 1, evidence: 0, lastUpdate: "", createdAt: "", updatedAt: "" },
        { id: "s2", name: "B", country: "Peru", commodity: "Cocoa", status: "Invited", risk: "Low", plots: 1, evidence: 0, lastUpdate: "", createdAt: "", updatedAt: "" },
      ],
      metrics: { supplierCount: 2, plotCount: 2, documentCount: 0, evidenceAverage: 0, workspaceReadiness: 8, auditPackCount: 0 },
    });
    const actions = generateNextBestActions({ data, highRiskSupplierCount: 0 });
    const evidenceAction = actions.find((a) => a.id === "collect-missing-evidence");
    expect(evidenceAction).toBeDefined();
    expect(evidenceAction!.priority).toBe(0);
    expect(evidenceAction!.affectedCount).toBe(2);
    // Adding evidence coverage must project a real positive readiness gain.
    expect(evidenceAction!.estimatedReadinessGain).toBeGreaterThan(0);
  });

  it("surfaces deforestation alerts at the very top", () => {
    const data = makeData({
      suppliers: [
        { id: "s1", name: "A", country: "Brazil", commodity: "Coffee", status: "Invited", risk: "High", plots: 1, evidence: 50, lastUpdate: "", createdAt: "", updatedAt: "" },
      ],
      metrics: { supplierCount: 1, plotCount: 1, documentCount: 1, evidenceAverage: 50, workspaceReadiness: 40, auditPackCount: 0 },
    });
    const actions = generateNextBestActions({
      data,
      highRiskSupplierCount: 1,
      alerts: [{ type: "gfw_deforestation", severity: "critical", title: "Deforestation detected", entityId: "p1" }],
    });
    expect(actions[0].id).toBe("resolve-deforestation-alerts");
  });

  it("caps the list at six actions and sorts by priority", () => {
    const suppliers = Array.from({ length: 10 }, (_, i) => ({
      id: `s${i}`, name: `S${i}`, country: "Brazil", commodity: "Coffee", status: "Invited",
      risk: "High", plots: 0, evidence: 0, lastUpdate: "", createdAt: "", updatedAt: "",
    }));
    const data = makeData({
      suppliers,
      documents: Array.from({ length: 8 }, (_, i) => ({ id: `d${i}`, title: "t", type: "Cert", supplier: "S", status: "Uploaded", confidence: 50, missing: [], createdAt: "", updatedAt: "" })),
      metrics: { supplierCount: 10, plotCount: 0, documentCount: 8, evidenceAverage: 0, workspaceReadiness: 5, auditPackCount: 0 },
    });
    const actions = generateNextBestActions({
      data, highRiskSupplierCount: 10, expiredEvidence: 2, ddsReadyWithoutRecord: 1,
    });
    expect(actions.length).toBeLessThanOrEqual(6);
    for (let i = 1; i < actions.length; i += 1) {
      expect(actions[i].priority).toBeGreaterThanOrEqual(actions[i - 1].priority);
    }
  });
});
