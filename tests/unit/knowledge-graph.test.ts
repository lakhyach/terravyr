import { describe, expect, it } from "vitest";
import { buildKnowledgeGraph } from "../../lib/knowledge-graph";
import type { WorkspaceData } from "../../lib/workspace-data";

const NOW = new Date("2026-06-23T00:00:00.000Z");

function makeData(): WorkspaceData {
  return {
    suppliers: [
      { id: "s1", name: "Riverbend", country: "Brazil", commodity: "Coffee", status: "Invited", risk: "High", plots: 0, evidence: 12, lastUpdate: "", createdAt: "", updatedAt: "" },
      { id: "s2", name: "Highland", country: "Colombia", commodity: "Coffee", status: "Evidence ready", risk: "Low", plots: 3, evidence: 88, lastUpdate: "", createdAt: "", updatedAt: "" },
      { id: "s3", name: "Delta", country: "Indonesia", commodity: "Palm oil", status: "Active", risk: "Critical", plots: 2, evidence: 40, lastUpdate: "", createdAt: "", updatedAt: "" },
    ],
    plots: [
      { id: "p1", supplierId: "s2", supplier: "Highland", crop: "Coffee", latitude: 1, longitude: 1, hectares: 10, deforestationRisk: "Low", evidence: "Validated", createdAt: "", updatedAt: "" },
      { id: "p2", supplierId: "s3", supplier: "Delta", crop: "Palm oil", latitude: 2, longitude: 2, hectares: 50, deforestationRisk: "High", evidence: "Pending", gfwAlertActive: true, createdAt: "", updatedAt: "" },
    ],
    documents: [
      { id: "d1", title: "FSC", type: "Certification", supplier: "Highland", supplierId: "s2", status: "Validated", confidence: 95, missing: [], expiresAt: "2027-06-01", createdAt: "2026-05-01", updatedAt: "2026-05-01" },
      { id: "d2", title: "Old cert", type: "Certification", supplier: "Delta", supplierId: "s3", status: "Uploaded", confidence: 30, missing: ["issuer"], expiresAt: "2026-02-01", createdAt: "2025-02-01", updatedAt: "2025-02-01" },
    ],
    reports: [], notifications: [], activity: [], aiJobs: [], apiTokens: [], webhookEndpoints: [],
    usage: { aiCreditsUsed: 0, aiCreditsLimit: 100, storageUsedGb: 0, storageLimitGb: 5, apiCalls: 0, apiLimit: 1000 },
    metrics: { evidenceAverage: 47, workspaceReadiness: 47, supplierCount: 3, plotCount: 2, documentCount: 2, mappedHectares: 60, auditPackCount: 0, queueCompletionPct: 0 },
    reviewPackets: [], workspaceSignalModel: {} as WorkspaceData["workspaceSignalModel"], analytics: {} as WorkspaceData["analytics"],
  } as WorkspaceData;
}

describe("KnowledgeGraph", () => {
  const graph = buildKnowledgeGraph(makeData(), undefined, NOW);

  it("builds supplier, plot and evidence nodes with HAS_PLOT / HAS_EVIDENCE edges", () => {
    expect(graph.nodesByType("supplier")).toHaveLength(3);
    expect(graph.nodesByType("plot")).toHaveLength(2);
    expect(graph.nodesByType("evidence")).toHaveLength(2);
    // Highland (s2) has one plot and one evidence doc.
    expect(graph.edgesFrom("supplier:s2", "HAS_PLOT")).toHaveLength(1);
    expect(graph.edgesFrom("supplier:s2", "HAS_EVIDENCE")).toHaveLength(1);
  });

  it("identifies suppliers with expired evidence (d2 expired before NOW)", () => {
    const expired = graph.suppliersWithExpiredEvidence().map((n) => n.label);
    expect(expired).toContain("Delta");
    expect(expired).not.toContain("Highland"); // FSC valid until 2027
  });

  it("identifies suppliers blocking DDS readiness, worst-first", () => {
    const blockers = graph.suppliersBlockingDds();
    expect(blockers.length).toBeGreaterThan(0);
    // Riverbend (no plots, 12% evidence) should be among the blockers.
    expect(blockers.map((b) => b.node.label)).toContain("Riverbend");
  });

  it("answers the relational expired+forecast query with citations", () => {
    const res = graph.query("Which suppliers have expired evidence and affect forecast risk?");
    expect(res.answer.length).toBeGreaterThan(10);
    expect(res.citations.length).toBeGreaterThan(0);
    expect(res.citations[0].entityType).toBe("supplier");
  });

  it("answers a plots query naming suppliers without geolocation", () => {
    const res = graph.query("which suppliers have no mapped plots?");
    expect(res.matchedSuppliers.map((m) => m.name)).toContain("Riverbend");
  });

  it("produces a context summary string for prompt grounding", () => {
    const summary = graph.toContextSummary();
    expect(summary).toMatch(/KNOWLEDGE GRAPH/);
    expect(summary).toMatch(/expired evidence/i);
  });
});
