import { describe, expect, it } from "vitest";
import { buildDeterministicCopilotAnswer, detectCopilotIntent } from "../../lib/ai-copilot";
import { buildWorkspaceInsights } from "../../lib/workspace-insights";
import type { WorkspaceData } from "../../lib/workspace-data";

const NOW = new Date("2026-06-23T00:00:00.000Z");

function makeData(): WorkspaceData {
  const base = {
    suppliers: [
      { id: "s1", name: "Riverbend", country: "Brazil", commodity: "Coffee", status: "Invited", risk: "High", plots: 0, evidence: 12, lastUpdate: "", createdAt: "", updatedAt: "" },
      { id: "s2", name: "Highland", country: "Colombia", commodity: "Coffee", status: "Evidence ready", risk: "Low", plots: 3, evidence: 88, lastUpdate: "", createdAt: "", updatedAt: "" },
    ],
    plots: [{ id: "p1", supplierId: "s2", supplier: "Highland", crop: "Coffee", latitude: 1, longitude: 1, hectares: 10, deforestationRisk: "Low", evidence: "Validated", createdAt: "", updatedAt: "" }],
    documents: [
      { id: "d1", title: "FSC", type: "Certification", supplier: "Highland", supplierId: "s2", status: "Validated", confidence: 95, missing: [], expiresAt: "2027-06-01", createdAt: "2026-05-01", updatedAt: "2026-05-01" },
      { id: "d2", title: "Old cert", type: "Certification", supplier: "Riverbend", supplierId: "s1", status: "Uploaded", confidence: 30, missing: ["issuer"], expiresAt: "2026-02-01", createdAt: "2025-02-01", updatedAt: "2025-02-01" },
    ],
    reports: [], notifications: [], activity: [], aiJobs: [], apiTokens: [], webhookEndpoints: [],
    usage: { aiCreditsUsed: 0, aiCreditsLimit: 100, storageUsedGb: 0, storageLimitGb: 5, apiCalls: 0, apiLimit: 1000 },
    metrics: { evidenceAverage: 50, workspaceReadiness: 48, supplierCount: 2, plotCount: 1, documentCount: 2, mappedHectares: 10, auditPackCount: 0, queueCompletionPct: 0 },
    reviewPackets: [], workspaceSignalModel: {} as WorkspaceData["workspaceSignalModel"], analytics: {} as WorkspaceData["analytics"],
  } as WorkspaceData;
  return base;
}

describe("buildDeterministicCopilotAnswer (LLM-free fallback)", () => {
  const insights = buildWorkspaceInsights(makeData(), NOW);
  const BANNED = /current limitation|temporarily unavailable|workspace data while|what you can do next|why it helps|where you stand|prioritized actions|projected impact/i;

  it("answers readiness questions with the exact workspace score, conversationally", () => {
    const a = buildDeterministicCopilotAnswer("Why is my readiness low?", insights);
    expect(a).toContain("48%");
    expect(a).toMatch(/Grade/);
    expect(a).not.toMatch(BANNED); // no internal/report wording, no "unavailable" disclaimer
  });

  it("answers supplier questions with real supplier citations", () => {
    const a = buildDeterministicCopilotAnswer("Which suppliers create the most risk?", insights);
    expect(a).toMatch(/\(supplier:s1\)|\(supplier:s2\)/);
    expect(a).not.toMatch(BANNED);
  });

  it("answers evidence questions citing expired-document count", () => {
    const a = buildDeterministicCopilotAnswer("What's my evidence quality?", insights);
    expect(a).toMatch(/expired/i);
    expect(a).toContain("/100");
  });

  it("answers 'what happens if I do nothing' from the forecast", () => {
    const a = buildDeterministicCopilotAnswer("What happens if I do nothing before the deadline?", insights);
    expect(a.length).toBeGreaterThan(40);
    expect(a).toMatch(/deadline|readiness/i);
  });

  it("never returns an empty answer for any topic, and never uses banned internal wording", () => {
    for (const q of ["overall health", "dds readiness", "what should I do", "board summary", "plot risk"]) {
      const a = buildDeterministicCopilotAnswer(q, insights);
      expect(a.trim().length).toBeGreaterThan(20);
      expect(a).not.toMatch(BANNED);
    }
  });

  // ── multi-step reasoning / planning (conversational, no report headers) ──
  it("builds a plan that names the target percentage and stays grounded", () => {
    const a = buildDeterministicCopilotAnswer("How do I reach 90% readiness?", insights);
    expect(a).toMatch(/90%/);
    expect(a).toContain("48%"); // grounded in current readiness
    expect(a).not.toMatch(BANNED);
  });

  it("defaults the plan target to 90% when none is given", () => {
    const a = buildDeterministicCopilotAnswer("Give me a step-by-step plan to improve", insights);
    expect(a).toMatch(/90%/);
  });

  // ── prioritization (names the single top thing, conversationally) ────────
  it("prioritization points to a concrete action or supplier", () => {
    const a = buildDeterministicCopilotAnswer("Which one should I prioritize first?", insights);
    expect(a).toMatch(/start with|\(supplier:s1\)|\(supplier:s2\)/i);
    expect(a).not.toMatch(BANNED);
  });

  // ── simplify / TL;DR ─────────────────────────────────────────────────────
  it("simplify produces a short summary with the score", () => {
    const a = buildDeterministicCopilotAnswer("Explain it simply", insights);
    expect(a).toMatch(/in short/i);
    expect(a).toContain("48%");
    expect(a).not.toMatch(BANNED);
  });

  it("greets an empty workspace warmly instead of printing zeros", () => {
    const emptyData = {
      ...makeData(),
      suppliers: [], plots: [], documents: [],
      metrics: { ...makeData().metrics, supplierCount: 0, plotCount: 0, documentCount: 0, workspaceReadiness: 0, evidenceAverage: 0 },
    } as WorkspaceData;
    const emptyInsights = buildWorkspaceInsights(emptyData, NOW);
    const a = buildDeterministicCopilotAnswer("What are my biggest risks?", emptyInsights);
    expect(a).toMatch(/just getting started|add (your )?(a few )?suppliers/i);
    expect(a).not.toMatch(BANNED);
  });
});

// ── V11: conversational intent + follow-up resolution ─────────────────────
describe("detectCopilotIntent (memory-aware follow-ups)", () => {
  it("detects plan, prioritize and simplify intents directly", () => {
    expect(detectCopilotIntent("How do I reach 90% readiness?")).toBe("plan");
    expect(detectCopilotIntent("Which one should I prioritize?")).toBe("prioritize");
    expect(detectCopilotIntent("Explain it simply")).toBe("simplify");
  });

  it("classifies direct topical questions", () => {
    expect(detectCopilotIntent("Show my riskiest suppliers")).toBe("suppliers");
    expect(detectCopilotIntent("What's my readiness score?")).toBe("readiness");
  });

  it("resolves a short follow-up reference using conversation history", () => {
    const history = [
      { role: "user", content: "Show my riskiest suppliers" },
      { role: "assistant", content: "Your highest-risk supplier is Riverbend..." },
    ];
    // "what about them?" has no topic on its own → inherits "suppliers" from history
    expect(detectCopilotIntent("what about them?", history)).toBe("suppliers");
  });

  it("does not hijack a follow-up that carries its own topic", () => {
    const history = [{ role: "user", content: "Show my riskiest suppliers" }];
    expect(detectCopilotIntent("what is my evidence quality?", history)).toBe("evidence");
  });

  it("falls back to general when a follow-up has no history to resolve from", () => {
    expect(detectCopilotIntent("what about it?")).toBe("general");
  });
});
