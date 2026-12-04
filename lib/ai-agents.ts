/**
 * Multi-Agent Orchestration + Deep Research Engine (V12 Phases 3, 4, 7).
 *
 * Specialist "agents" (compliance, supplier, evidence, risk, forecast, executive)
 * are pure functions that each produce a GROUNDED report by reading the existing
 * intelligence layer (`WorkspaceInsights`) and the Knowledge Graph. They do NOT
 * recompute risk/evidence/forecast logic — they explain and correlate it.
 *
 * The orchestrator selects the relevant agents for a question, then the Deep
 * Research engine runs a multi-step investigation (gather → analyze → correlate →
 * synthesize → recommend) and renders a cited answer. Used by the AIBrain to give
 * ChatGPT/Claude-level reasoning while staying fully grounded in Terravyr data.
 */

import type { WorkspaceInsights } from "@/lib/workspace-insights";
import { KnowledgeGraph, type GraphCitation } from "@/lib/knowledge-graph";

export type AgentName = "compliance" | "supplier" | "evidence" | "risk" | "forecast" | "executive";

export type AgentReport = {
  agent: AgentName;
  summary: string;
  findings: string[];
  citations: GraphCitation[];
};

export type ResearchStep = {
  step: number;
  title: string;
  observation: string;
  citations: GraphCitation[];
};

export type DeepResearchResult = {
  question: string;
  steps: ResearchStep[];
  synthesis: string;
  recommendations: string[];
  citations: GraphCitation[];
  agentsUsed: AgentName[];
};

const supplierCitations = (graph: KnowledgeGraph, ids: string[]): GraphCitation[] =>
  ids
    .map((id) => graph.nodes.get(`supplier:${id}`))
    .filter((n): n is NonNullable<typeof n> => Boolean(n))
    .map((n) => ({ entityType: "supplier" as const, entityId: n.id.replace(/^supplier:/, ""), entityName: n.label }));

// ─── Specialist agents ──────────────────────────────────────────────────

export function riskAgent(insights: WorkspaceInsights, graph: KnowledgeGraph): AgentReport {
  const { risk } = insights;
  const criticalPath = risk.criticalPath.slice(0, 5);
  return {
    agent: "risk",
    summary: `Overall risk ${risk.overallScore}/100 (${risk.overallTier}); ${risk.highRiskCount} high-risk supplier(s).`,
    findings: [
      ...risk.topFactors.slice(0, 3).map((f) => `${f.name}: ${f.description}`),
      criticalPath.length ? `Critical path: ${criticalPath.map((s) => `${s.name} (${s.score}/100)`).join(", ")}.` : "No suppliers above the risk threshold.",
    ],
    citations: supplierCitations(graph, criticalPath.map((s) => s.id)),
  };
}

export function evidenceAgent(insights: WorkspaceInsights, graph: KnowledgeGraph): AgentReport {
  const { evidence } = insights;
  const expired = graph.suppliersWithExpiredEvidence();
  return {
    agent: "evidence",
    summary: `Evidence quality averages ${evidence.averageOverall}/100 across ${evidence.documentCount} document(s); ${evidence.expiredCount} expired.`,
    findings: [
      ...evidence.topFindings.slice(0, 3).map((f) => `${f.message} → ${f.improvement}`),
      expired.length ? `Suppliers with expired evidence: ${expired.map((n) => n.label).join(", ")}.` : "No suppliers have expired evidence.",
    ],
    citations: expired.slice(0, 5).map((n) => ({ entityType: "supplier", entityId: n.id.replace(/^supplier:/, ""), entityName: n.label })),
  };
}

export function supplierAgent(insights: WorkspaceInsights, graph: KnowledgeGraph): AgentReport {
  const spotlight = insights.suppliers.spotlight.slice(0, 4);
  return {
    agent: "supplier",
    summary: `${insights.suppliers.total} supplier(s) tracked; spotlight on the ${spotlight.length} highest-risk.`,
    findings: spotlight.map((s) => `${s.supplierName}: health ${s.scores.health}/100 (Grade ${s.healthGrade}), risk ${s.scores.risk}/100, readiness ${s.scores.readiness}% — ${s.recommendations[0]?.title ?? "review evidence"}.`),
    citations: supplierCitations(graph, spotlight.map((s) => s.supplierId)),
  };
}

export function forecastAgent(insights: WorkspaceInsights, _graph: KnowledgeGraph): AgentReport {
  const f = insights.forecast;
  const at90 = f.readiness.find((p) => p.horizonDays === 90);
  return {
    agent: "forecast",
    summary: `Projected ${f.projectedReadinessAtDeadline}% at the deadline (${f.willMeetDeadline ? "on track" : "at risk"}); ${f.weeklyImprovementRate}%/week pace.`,
    findings: [
      at90 ? `90-day outlook — do nothing: ${at90.doNothing}%, current pace: ${at90.currentPace}%, with recommended actions: ${at90.recommendedActions}%.` : "Forecast horizon unavailable.",
      `Do-nothing outlook: ${f.narrative.doNothing}`,
    ],
    citations: [],
  };
}

export function complianceAgent(insights: WorkspaceInsights, _graph: KnowledgeGraph): AgentReport {
  const { readiness, dds } = insights;
  return {
    agent: "compliance",
    summary: `Readiness ${readiness.score}% (Grade ${readiness.grade}); ${readiness.daysToDeadline} days to the EUDR deadline.`,
    findings: [
      `DDS: ${dds.ready} ready, ${dds.notReady} not ready (avg ${dds.totalScore}%).`,
      `Evidence average ${readiness.evidenceAverage}%.`,
    ],
    citations: [],
  };
}

export function executiveAgent(insights: WorkspaceInsights, _graph: KnowledgeGraph): AgentReport {
  const { executive } = insights;
  return {
    agent: "executive",
    summary: executive.headline,
    findings: [
      `Top risks: ${executive.topRisks.map((r) => r.label).join("; ") || "none"}.`,
      `Top opportunities: ${executive.topOpportunities.map((o) => o.label).join("; ") || "none"}.`,
    ],
    citations: [],
  };
}

const AGENTS: Record<AgentName, (i: WorkspaceInsights, g: KnowledgeGraph) => AgentReport> = {
  risk: riskAgent,
  evidence: evidenceAgent,
  supplier: supplierAgent,
  forecast: forecastAgent,
  compliance: complianceAgent,
  executive: executiveAgent,
};

/**
 * Select the specialist agents relevant to a question. Defaults to a broad
 * executive investigation when intent is ambiguous (so answers are never empty).
 */
export function selectAgents(question: string): AgentName[] {
  const q = question.toLowerCase();
  const picked = new Set<AgentName>();
  if (/\brisk|riskiest|exposure|dangerous|threat\b/.test(q)) picked.add("risk");
  if (/\bevidence|document|expir|certificat|missing\b/.test(q)) picked.add("evidence");
  if (/\bsupplier|vendor|producer\b/.test(q)) picked.add("supplier");
  if (/\bforecast|deadline|90|projection|on track|reach|hit\b/.test(q)) picked.add("forecast");
  if (/\bdds|due diligence|readiness|compliant|compliance\b/.test(q)) picked.add("compliance");
  if (/\bboard|executive|investor|leadership|strateg|biggest\b/.test(q)) picked.add("executive");

  if (picked.size === 0) {
    return ["executive", "risk", "forecast"];
  }
  // Always anchor a reach/plan question with the forecast + actions context.
  if (/\breach|hit|path|plan|90%|target\b/.test(q)) {
    picked.add("forecast");
    picked.add("compliance");
  }
  return [...picked];
}

/** Run the selected agents and return their grounded reports. */
export function runAgents(names: AgentName[], insights: WorkspaceInsights, graph: KnowledgeGraph): AgentReport[] {
  return names.map((n) => AGENTS[n](insights, graph));
}

/**
 * Deep Research — multi-step investigation that gathers agent findings, correlates
 * them through the knowledge graph, then synthesizes a grounded recommendation.
 */
export function runDeepResearch(question: string, insights: WorkspaceInsights, graph: KnowledgeGraph): DeepResearchResult {
  const agentsUsed = selectAgents(question);
  const reports = runAgents(agentsUsed, insights, graph);

  const steps: ResearchStep[] = reports.map((r, i) => ({
    step: i + 1,
    title: `${r.agent[0].toUpperCase()}${r.agent.slice(1)} analysis`,
    observation: [r.summary, ...r.findings].join(" "),
    citations: r.citations,
  }));

  // Correlation step via the graph: who is both expired AND on the forecast path.
  const expiredSet = new Set(graph.suppliersWithExpiredEvidence().map((n) => n.id));
  const compounded = graph.suppliersAffectingForecast().filter((n) => expiredSet.has(n.id));
  if (compounded.length) {
    steps.push({
      step: steps.length + 1,
      title: "Cross-signal correlation",
      observation: `${compounded.length} supplier(s) compound risk — expired evidence AND on the forecast critical path: ${compounded.map((n) => n.label).join(", ")}. These are the highest-leverage fixes.`,
      citations: compounded.slice(0, 5).map((n) => ({ entityType: "supplier", entityId: n.id.replace(/^supplier:/, ""), entityName: n.label })),
    });
  }

  const f = insights.forecast;
  const at90 = f.readiness.find((p) => p.horizonDays === 90);
  const recommendations = insights.nextBestActions.slice(0, 4).map(
    (a) => `${a.title}${a.estimatedReadinessGain > 0 ? ` (~+${a.estimatedReadinessGain}% readiness)` : ""} — ${a.cta}`,
  );

  const synthesis =
    `Current readiness is ${insights.readiness.score}% (Grade ${insights.readiness.grade}) with ${insights.readiness.daysToDeadline} days to the EUDR deadline. ` +
    `The biggest drags are ${insights.executive.topRisks.map((r) => r.label).join(", ") || "minimal"}. ` +
    `On the current pace the workspace reaches ~${at90?.currentPace ?? "?"}% in 90 days; completing the recommended actions projects ~${at90?.recommendedActions ?? "?"}% (vs ~${at90?.doNothing ?? "?"}% if nothing changes).`;

  const citations = dedupeCitations(steps.flatMap((s) => s.citations));
  return { question, steps, synthesis, recommendations, citations, agentsUsed };
}

function dedupeCitations(citations: GraphCitation[]): GraphCitation[] {
  const seen = new Set<string>();
  const out: GraphCitation[] = [];
  for (const c of citations) {
    const key = `${c.entityType}:${c.entityId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(c);
  }
  return out;
}

/**
 * Render a deep-research result into a polished, customer-facing answer (V19).
 *
 * Leads with the synthesis (the answer), then a short list of recommended next
 * steps. It does NOT expose the agent investigation as a numbered reasoning chain
 * — the intelligence sources are surfaced separately as chips in the UI. Supplier
 * mentions use [Name](supplier:ID) so citation chips render.
 */
export function renderResearchAnswer(result: DeepResearchResult): string {
  const citeMap = new Map(result.citations.map((c) => [c.entityName, c.entityId]));
  const linkify = (text: string): string => {
    let out = text;
    for (const [name, id] of citeMap) {
      const re = new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b(?!\\])`);
      out = out.replace(re, `[${name}](supplier:${id})`);
    }
    return out;
  };

  // Surface the cross-signal correlation as a natural sentence (not a "step").
  const correlation = result.steps.find((s) => s.title === "Cross-signal correlation");
  const synthesis = linkify(result.synthesis);
  const correlationLine = correlation ? ` ${linkify(correlation.observation)}` : "";

  const recLines = result.recommendations.length
    ? result.recommendations.map((r, i) => `${i + 1}. ${r}`).join("\n")
    : "";

  return recLines
    ? `${synthesis}${correlationLine}\n\nHere's where I'd focus next:\n${recLines}`
    : `${synthesis}${correlationLine}\n\nYou're in good standing — keeping your evidence current is the main thing from here.`;
}

/** Detect whether a question warrants the multi-step deep-research treatment. */
export function isDeepResearchQuery(question: string): boolean {
  const q = question.toLowerCase();
  return (
    /\b(why|how|what'?s preventing|what is preventing|fastest|biggest|largest|deep dive|investigate|analy[sz]e|root cause|breakdown)\b/.test(q) ||
    /\bhow (do|can|should) (i|we)\b.*\b(reach|get to|hit|improve|fix)\b/.test(q) ||
    /\breach\b.*\d{1,3}\s*%/.test(q)
  );
}

// ─── Reasoning sources + follow-up suggestions (V14 Phase 3) ──────────────

const AGENT_LABELS: Record<AgentName, string> = {
  risk: "Risk Intelligence",
  evidence: "Evidence Intelligence",
  supplier: "Supplier Intelligence",
  forecast: "Forecast Engine",
  compliance: "Compliance Analysis",
  executive: "Executive Briefing",
};

/**
 * High-level intelligence systems consulted for a turn (Phase 3 Reasoning Layer).
 * Reflects what ACTUALLY ran — never chain-of-thought, only source attribution.
 */
export function summarizeReasoningSources(
  insights: WorkspaceInsights,
  question: string,
  usedDeepResearch: boolean,
): string[] {
  const sources = new Set<string>(["Workspace Insights"]);
  if (insights.suppliers.total > 0) {
    sources.add("Risk Intelligence");
    sources.add("Supplier Intelligence");
  }
  if (insights.evidence.documentCount > 0) sources.add("Evidence Intelligence");
  sources.add("Forecast Engine");
  if (usedDeepResearch) {
    sources.add("Knowledge Graph");
    for (const agent of selectAgents(question)) sources.add(AGENT_LABELS[agent]);
  }
  return [...sources];
}

/**
 * Grounded follow-up questions generated from the LIVE workspace state (Phase 3
 * Investigation Layer). Every suggestion is gated on a real condition — never a
 * static button. Returns up to `limit` questions.
 */
export function buildFollowUpSuggestions(
  insights: WorkspaceInsights,
  graph: KnowledgeGraph,
  limit = 4,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (q: string) => {
    if (!seen.has(q)) {
      seen.add(q);
      out.push(q);
    }
  };

  if (insights.risk.highRiskCount > 0) add("Which suppliers create the most risk right now?");
  if (graph.suppliersWithExpiredEvidence().length > 0) add("Which suppliers have expired evidence?");
  if (!insights.forecast.willMeetDeadline) add("What's the fastest path to hit the EUDR deadline?");
  if (insights.dds.notReady > 0) add("What's blocking my DDS readiness?");
  if (graph.suppliersBlockingDds().length > 0) add("How do I reach 90% readiness?");
  if (insights.evidence.expiredCount > 0 || insights.evidence.averageOverall < 80) {
    add("How do I improve my evidence quality fastest?");
  }
  if (insights.nextBestActions.length > 0) add("What should I prioritize next?");
  // Always-useful executive framing if nothing else surfaced.
  add("Give me a board-level summary of where we stand.");

  return out.slice(0, limit);
}

