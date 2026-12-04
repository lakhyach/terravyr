import { describe, expect, it } from "vitest";
import { buildKnowledgeGraph } from "../../lib/knowledge-graph";
import { buildWorkspaceInsights } from "../../lib/workspace-insights";
import {
  selectAgents,
  runAgents,
  runDeepResearch,
  renderResearchAnswer,
  isDeepResearchQuery,
  summarizeReasoningSources,
  buildFollowUpSuggestions,
} from "../../lib/ai-agents";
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
    ],
    documents: [
      { id: "d2", title: "Old cert", type: "Certification", supplier: "Delta", supplierId: "s3", status: "Uploaded", confidence: 30, missing: ["issuer"], expiresAt: "2026-02-01", createdAt: "2025-02-01", updatedAt: "2025-02-01" },
    ],
    reports: [], notifications: [], activity: [], aiJobs: [], apiTokens: [], webhookEndpoints: [],
    usage: { aiCreditsUsed: 0, aiCreditsLimit: 100, storageUsedGb: 0, storageLimitGb: 5, apiCalls: 0, apiLimit: 1000 },
    metrics: { evidenceAverage: 47, workspaceReadiness: 47, supplierCount: 3, plotCount: 1, documentCount: 1, mappedHectares: 10, auditPackCount: 0, queueCompletionPct: 0 },
    reviewPackets: [], workspaceSignalModel: {} as WorkspaceData["workspaceSignalModel"], analytics: {} as WorkspaceData["analytics"],
  } as WorkspaceData;
}

const insights = buildWorkspaceInsights(makeData(), NOW);
const graph = buildKnowledgeGraph(makeData(), insights, NOW);

describe("agent selection + execution", () => {
  it("selects relevant agents per question", () => {
    expect(selectAgents("which suppliers create the most risk?")).toContain("risk");
    expect(selectAgents("what evidence is missing?")).toContain("evidence");
    expect(selectAgents("prepare a board summary")).toContain("executive");
  });

  it("falls back to a broad investigation for ambiguous questions", () => {
    const agents = selectAgents("tell me about my workspace");
    expect(agents).toContain("executive");
    expect(agents.length).toBeGreaterThanOrEqual(3);
  });

  it("each agent returns a grounded summary and findings", () => {
    const reports = runAgents(["risk", "evidence", "forecast"], insights, graph);
    for (const r of reports) {
      expect(r.summary.length).toBeGreaterThan(10);
      expect(Array.isArray(r.findings)).toBe(true);
    }
  });
});

describe("deep research", () => {
  it("detects deep-research questions", () => {
    expect(isDeepResearchQuery("Why can't we reach 90% readiness?")).toBe(true);
    expect(isDeepResearchQuery("What is the fastest path to DDS approval?")).toBe(true);
    expect(isDeepResearchQuery("hi")).toBe(false);
  });

  it("runs a multi-step investigation with synthesis and recommendations", () => {
    const res = runDeepResearch("What is preventing us from reaching 90% readiness?", insights, graph);
    expect(res.steps.length).toBeGreaterThanOrEqual(3);
    expect(res.synthesis).toMatch(/readiness/i);
    expect(res.agentsUsed.length).toBeGreaterThan(0);
  });

  it("renders a polished customer-facing answer (no exposed reasoning chain)", () => {
    const res = runDeepResearch("Which suppliers create the largest compliance risk?", insights, graph);
    const answer = renderResearchAnswer(res);
    expect(answer).toMatch(/readiness/i); // leads with the synthesis answer
    expect(answer).toMatch(/focus next|good standing/i); // recommended next steps
    // must NOT expose the internal investigation / reasoning chain
    expect(answer).not.toMatch(/Deep research:|Investigation \(|agents\):|Synthesis —/);
    // supplier citations still render when matched suppliers exist
    if (res.citations.length > 0) {
      expect(answer).toMatch(/\(supplier:s\d\)/);
    }
  });

  it("correlates expired evidence with the forecast critical path", () => {
    const res = runDeepResearch("deep dive on our compliance risk", insights, graph);
    // Delta has expired evidence and is Critical risk → should appear in correlation/citations.
    const hasDelta = res.citations.some((c) => c.entityName === "Delta") ||
      res.steps.some((s) => s.observation.includes("Delta"));
    expect(hasDelta).toBe(true);
  });
});

describe("reasoning sources + follow-up suggestions (V14)", () => {
  it("reports the intelligence systems actually consulted", () => {
    const sources = summarizeReasoningSources(insights, "what are my risks?", false);
    expect(sources).toContain("Workspace Insights");
    expect(sources).toContain("Risk Intelligence"); // workspace has suppliers
    expect(sources).toContain("Evidence Intelligence"); // workspace has a document
    expect(sources).toContain("Forecast Engine");
    expect(sources).not.toContain("Knowledge Graph"); // not deep research
  });

  it("adds Knowledge Graph + agent sources for deep research", () => {
    const sources = summarizeReasoningSources(insights, "why can't we reach 90%?", true);
    expect(sources).toContain("Knowledge Graph");
    // selectAgents for a reach/90% question includes forecast + compliance
    expect(sources).toContain("Forecast Engine");
  });

  it("generates grounded follow-up questions gated on real workspace state", () => {
    const suggestions = buildFollowUpSuggestions(insights, graph);
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.length).toBeLessThanOrEqual(4);
    // Delta has expired evidence in the fixture → that investigation should surface.
    expect(suggestions.some((s) => /expired evidence/i.test(s))).toBe(true);
    // every suggestion is a non-empty question string
    for (const s of suggestions) expect(s.trim().length).toBeGreaterThan(8);
  });

  it("always offers at least a board-level summary as a fallback investigation", () => {
    // Empty workspace → minimal conditions, but suggestions must never be empty.
    const emptyData = {
      ...makeData(),
      suppliers: [], plots: [], documents: [],
      metrics: { ...makeData().metrics, supplierCount: 0, plotCount: 0, documentCount: 0, workspaceReadiness: 0, evidenceAverage: 0 },
    } as WorkspaceData;
    const emptyInsights = buildWorkspaceInsights(emptyData, NOW);
    const emptyGraph = buildKnowledgeGraph(emptyData, emptyInsights, NOW);
    const suggestions = buildFollowUpSuggestions(emptyInsights, emptyGraph);
    expect(suggestions.length).toBeGreaterThan(0);
  });
});
