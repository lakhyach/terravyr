/**
 * AI Compliance Copilot — context assembly and citation engine
 * Provides workspace-aware context for the chat interface
 */

import type { WorkspaceData } from "@/lib/workspace-data";
import type { WorkspaceInsights } from "@/lib/workspace-insights";

export type CopilotContext = {
  workspaceSummary: {
    readiness: number;
    supplierCount: number;
    highRiskCount: number;
    missingEvidenceCount: number;
    activePlotAlerts: number;
    daysToEudr: number;
    lastReportDate: string | null;
    healthGrade: string;
  };
  suppliers: Array<{
    id: string;
    name: string;
    country: string;
    commodity: string;
    risk: string;
    evidencePct: number;
    plots: number;
  }>;
  evidenceGaps: Array<{
    supplierName: string;
    supplierId: string;
    evidencePct: number;
    status: string;
  }>;
  plots: Array<{
    id: string;
    supplierId: string;
    crop: string;
    deforestationRisk: string;
    evidenceStatus: string;
    gfwAlertActive?: boolean;
  }>;
  recentActivity: Array<{
    action: string;
    object: string;
    target: string;
    time: string;
  }>;
  pendingDocuments: number;
  reportCount: number;
};

export type CopilotCitation = {
  entityType: "supplier" | "plot" | "evidence" | "report";
  entityId: string;
  entityName: string;
  relevantField: string;
  url: string;
};

/**
 * Assemble workspace context for the AI Copilot from WorkspaceData.
 * Returns a compact JSON-serializable object optimised for token efficiency.
 */
export function assembleCopilotContext(data: WorkspaceData): CopilotContext {
  const eudrDeadline = new Date("2026-12-30T00:00:00Z");
  const daysToEudr = Math.max(0, Math.ceil((eudrDeadline.getTime() - Date.now()) / (1000 * 60 * 60 * 24)));

  const readiness = data.metrics.workspaceReadiness;
  const healthGrade =
    readiness >= 90 ? "A" : readiness >= 75 ? "B" : readiness >= 60 ? "C" : readiness >= 40 ? "D" : "F";

  const highRiskCount = data.suppliers.filter(
    (s) => s.risk === "High" || s.risk === "Critical"
  ).length;

  const missingEvidenceCount = data.suppliers.filter(
    (s) => s.evidence < 30
  ).length;

  const lastReport = data.reports.length > 0 ? data.reports[0].generatedAt : null;

  // Evidence gaps — suppliers with low evidence coverage
  const evidenceGaps = data.suppliers
    .filter((s) => s.evidence < 80)
    .sort((a, b) => a.evidence - b.evidence)
    .slice(0, 10)
    .map((s) => ({
      supplierName: s.name,
      supplierId: s.id,
      evidencePct: s.evidence,
      status: s.status,
    }));

  return {
    workspaceSummary: {
      readiness,
      supplierCount: data.metrics.supplierCount,
      highRiskCount,
      missingEvidenceCount,
      activePlotAlerts: data.plots.filter((p) => p.deforestationRisk === "High" || p.deforestationRisk === "Critical").length,
      daysToEudr,
      lastReportDate: lastReport,
      healthGrade,
    },
    suppliers: data.suppliers.slice(0, 30).map((s) => ({
      id: s.id,
      name: s.name,
      country: s.country,
      commodity: s.commodity,
      risk: s.risk,
      evidencePct: s.evidence,
      plots: s.plots,
    })),
    evidenceGaps,
    plots: data.plots.slice(0, 50).map((p) => ({
      id: p.id,
      supplierId: p.supplierId,
      crop: p.crop,
      deforestationRisk: p.deforestationRisk,
      evidenceStatus: p.evidence,
    })),
    recentActivity: data.activity.slice(0, 10).map((a) => ({
      action: a.action,
      object: a.object,
      target: a.target,
      time: a.time,
    })),
    pendingDocuments: data.documents.filter(
      (d) => d.status === "Needs review" || d.status === "Uploaded"
    ).length,
    reportCount: data.metrics.auditPackCount,
  };
}

/**
 * Build the system prompt for the AI Copilot.
 */
export function buildCopilotSystemPrompt(context: CopilotContext): string {
  const { workspaceSummary: ws } = context;

  return `You are Terravyr's AI Compliance Copilot — an expert in EU Deforestation Regulation (EUDR) compliance.

CURRENT WORKSPACE STATE:
- Readiness: ${ws.readiness}% (Grade ${ws.healthGrade})
- Suppliers: ${ws.supplierCount} total, ${ws.highRiskCount} high-risk
- Days until EUDR enforcement deadline: ${ws.daysToEudr}
- Missing evidence: ${ws.missingEvidenceCount} suppliers below 30% coverage
- Active plot risk alerts: ${ws.activePlotAlerts}
- Audit packs generated: ${context.recentActivity.filter((a) => a.action.includes("report")).length}
- Last report: ${ws.lastReportDate ?? "None yet"}
- Pending documents for review: ${context.pendingDocuments}

SUPPLIER COVERAGE (top 30):
${context.suppliers.map((s) => `  - ${s.name} | ${s.country} | ${s.commodity} | ${s.evidencePct}% | Risk: ${s.risk}`).join("\n")}

EVIDENCE GAPS (suppliers below 80%):
${context.evidenceGaps.map((g) => `  - ${g.supplierName} | ${g.evidencePct}% | ${g.status}`).join("\n")}

INSTRUCTIONS:
1. Answer questions about EUDR compliance, supplier readiness, and evidence gaps
2. Provide specific, actionable recommendations based on the workspace data above
3. When referencing a supplier or plot, include their ID in your response using this format: [Supplier Name](supplier:SUPPLIER_ID)
4. Keep responses concise and structured with bullet points where helpful
5. If asked about a topic not covered by the workspace data, be honest about limitations
6. Always quantify impact: "This affects 3 of your 12 suppliers" not vague advice`;
}

/**
 * Copilot V2 (V8) — append the unified WorkspaceInsights layer to the system prompt
 * so the assistant can answer "why is readiness low / what happens if I do nothing /
 * what if I complete the actions" strictly from real, deterministic workspace facts.
 * Every line here is a number computed by the insight engines, not the LLM.
 */
export function buildInsightsBriefing(insights: WorkspaceInsights): string {
  const f = insights.forecast;
  const at90 = f.readiness.find((p) => p.horizonDays === 90);
  const risks = insights.executive.topRisks.map((r) => `  - ${r.label}: ${r.detail}`).join("\n") || "  - None detected";
  const opps = insights.executive.topOpportunities.map((o) => `  - ${o.label}: ${o.detail}`).join("\n") || "  - None outstanding";
  const spotlight = insights.suppliers.spotlight
    .map((s) => `  - ${s.supplierName}: health ${s.scores.health}/100 (Grade ${s.healthGrade}), risk ${s.scores.risk}/100, readiness ${s.scores.readiness}%`)
    .join("\n") || "  - No suppliers yet";
  const actions = insights.nextBestActions
    .map((a, i) => `  ${i + 1}. ${a.title}${a.estimatedReadinessGain > 0 ? ` (~+${a.estimatedReadinessGain}% readiness)` : ""} — ${a.cta}`)
    .join("\n") || "  - None";

  return `WORKSPACE INTELLIGENCE (deterministic — use these exact facts; do not invent numbers):

READINESS & FORECAST:
- Current readiness: ${insights.readiness.score}% (Grade ${insights.readiness.grade}); ${insights.readiness.daysToDeadline} days to EUDR deadline.
- Weekly improvement rate: ${f.weeklyImprovementRate}%/week. Projected at deadline: ${f.projectedReadinessAtDeadline}% (${f.willMeetDeadline ? "ON TRACK" : "AT RISK"}).
- 90-day forecast — do nothing: ${at90?.doNothing ?? "?"}%, current pace: ${at90?.currentPace ?? "?"}%, with recommended actions: ${at90?.recommendedActions ?? "?"}%.
- "Do nothing" outlook: ${f.narrative.doNothing}

RISK:
- Overall risk ${insights.risk.overallScore}/100 (${insights.risk.overallTier}); ${insights.risk.highRiskCount} high-risk suppliers.
- Top risk factors:
${risks}

EVIDENCE INTELLIGENCE:
- ${insights.evidence.documentCount} documents, average quality ${insights.evidence.averageOverall}/100, ${insights.evidence.expiredCount} expired.
- Top evidence findings: ${insights.evidence.topFindings.map((x) => x.message).join("; ") || "none"}

DDS: ${insights.dds.ready} ready, ${insights.dds.notReady} not ready (avg ${insights.dds.totalScore}%).

HIGHEST-RISK SUPPLIERS:
${spotlight}

TOP OPPORTUNITIES:
${opps}

NEXT BEST ACTIONS (ranked by impact):
${actions}

When asked "why is readiness low", cite the top risk factors and evidence findings above.
When asked "what happens if I do nothing", cite the do-nothing forecast.
When asked "what if I complete the actions", cite the recommended-actions forecast.`;
}

// ─── Specialised AI Prompts ──────────────────────────────────────────────

/**
 * System prompt for the AI DDS Generator.
 * Used to generate a structured Due Diligence Statement draft.
 */
export function buildDdsGeneratorPrompt(supplier: {
  name: string;
  country: string;
  commodity: string;
  evidence: number;
  plots: number;
}, evidenceSummary: string): string {
  return `You are a EUDR compliance expert drafting a Due Diligence Statement (DDS) under EU Regulation 2023/1115.

SUPPLIER DETAILS:
- Name: ${supplier.name}
- Country of origin: ${supplier.country}
- Commodity: ${supplier.commodity}
- Evidence coverage: ${supplier.evidence}%
- Production plots mapped: ${supplier.plots}

EVIDENCE SUMMARY:
${evidenceSummary}

TASK: Draft a structured DDS for this supplier including:
1. **Supplier identification** — name, country, commodity, contact details placeholder
2. **Geolocation statement** — confirm plots are mapped and coordinates available
3. **Risk assessment summary** — based on country/commodity risk profile
4. **Evidence collected** — list of evidence types provided
5. **Due diligence conclusion** — negligible / standard / high risk determination with justification
6. **Compliance declaration** — Article 4 EUDR compliance statement

Use formal regulatory language. Flag any gaps with [MISSING: description] placeholders.
Keep each section under 150 words. Total DDS draft should be under 1,000 words.`;
}

/**
 * Deterministic per-supplier DDS draft (V12) — used when BOTH OpenAI and Groq are
 * unavailable so the DDS generator never returns a static error. Composes a
 * structured Article 4 draft from REAL supplier/evidence/plot facts. No fabrication:
 * gaps are marked with [MISSING: …] exactly like the AI path is instructed to.
 */
export function buildDeterministicDdsDraft(supplier: {
  name: string;
  country: string;
  commodity: string;
  evidence: number;
  plots: number;
}, evidenceSummary: string, riskLevel: string): string {
  const { name, country, commodity, evidence, plots } = supplier;
  const geo = plots > 0
    ? `${plots} production plot(s) are mapped with geolocation coordinates available for the supply base.`
    : `[MISSING: production plot geolocation — EUDR Article 9 requires GPS coordinates or polygons].`;
  const riskJustification =
    riskLevel === "negligible"
      ? "Evidence coverage and geolocation meet the threshold for a negligible-risk determination."
      : riskLevel === "standard"
        ? "Partial evidence coverage supports a standard-risk determination pending completion of outstanding documents."
        : "Insufficient evidence coverage results in a high-risk determination requiring enhanced due diligence.";
  return [
    `DUE DILIGENCE STATEMENT (DRAFT) — EU Regulation 2023/1115`,
    ``,
    `1. Supplier identification`,
    `   Name: ${name}`,
    `   Country of origin: ${country}`,
    `   Commodity: ${commodity}`,
    `   Contact: [MISSING: supplier contact details]`,
    ``,
    `2. Geolocation statement`,
    `   ${geo}`,
    ``,
    `3. Risk assessment summary`,
    `   Evidence coverage: ${evidence}%. Country/commodity profile: ${commodity} sourced from ${country}.`,
    `   Determination: ${riskLevel.toUpperCase()} risk. ${riskJustification}`,
    ``,
    `4. Evidence collected`,
    `   ${evidenceSummary}`,
    ``,
    `5. Due diligence conclusion`,
    `   ${riskLevel === "high" ? "Enhanced due diligence and third-party verification are required before placing products on the EU market." : "Due diligence obligations under Article 8 have been substantially addressed; complete any [MISSING] items before submission."}`,
    ``,
    `6. Compliance declaration`,
    `   The operator declares, under Article 4(2) of Regulation (EU) 2023/1115, that based on the evidence recorded for ${name}, the relevant products have been assessed as ${riskLevel}-risk for deforestation. Items marked [MISSING] must be resolved prior to TRACES submission.`,
    ``,
    `_(Draft generated from your workspace records while the AI language model is temporarily unavailable. Figures are exact; review before submission.)_`,
  ].join("\n");
}
export function buildEvidenceReviewerPrompt(documentType: string, extractedText: string): string {
  return `You are a EUDR evidence review specialist assessing whether a document satisfies EUDR Article 9 evidence requirements.

DOCUMENT TYPE: ${documentType}
EXTRACTED CONTENT:
${extractedText.slice(0, 3000)}

ASSESSMENT TASK:
1. **Relevance** — Does this document type satisfy EUDR evidence requirements? (yes/partial/no)
2. **Completeness** — List what required fields ARE present
3. **Missing fields** — List what fields are ABSENT that are required for EUDR compliance
4. **Authenticity signals** — Note any markers of document legitimacy (issuer, date, seal, reference number)
5. **Risk flags** — Note any inconsistencies, expired dates, or suspicious elements
6. **Recommended action** — approve / request supplement / reject with reason

Respond in structured JSON format:
{
  "relevance": "yes|partial|no",
  "presentFields": [],
  "missingFields": [],
  "authenticitySignals": [],
  "riskFlags": [],
  "decision": "approve|supplement|reject",
  "reason": "string",
  "confidence": 0.0-1.0
}`;}

/**
 * System prompt for the AI Workflow Assistant.
 * Used to guide users through compliance workflow steps.
 */
export function buildWorkflowAssistantPrompt(params: {
  workflowType: string;
  currentStep: string;
  supplierName: string;
  pendingActions: string[];
}): string {
  const { workflowType, currentStep, supplierName, pendingActions } = params;
  return `You are a EUDR compliance workflow assistant guiding a user through a ${workflowType} workflow for supplier ${supplierName}.

CURRENT STEP: ${currentStep}
PENDING ACTIONS:
${pendingActions.map((a, i) => `${i + 1}. ${a}`).join("\n")}

Your role:
- Explain what the current step requires and why it matters for EUDR compliance
- Identify what information or documents are needed to complete this step
- Suggest the most efficient path to completion
- Flag any risks or blockers that may delay the workflow
- Provide estimated time to complete each pending action

Be concise (max 200 words per response) and action-oriented. Use numbered steps for multi-step guidance.`;
}

/**
 * Classify whether a user message is a DDS generation request.
 */
export function isDdsGenerationRequest(message: string): boolean {
  const lowerMsg = message.toLowerCase();
  return [
    "generate dds", "create dds", "draft dds", "due diligence statement",
    "dds draft", "submit dds", "prepare dds", "write dds", "dds for",
  ].some((kw) => lowerMsg.includes(kw));
}

/**
 * Classify whether a user message is an evidence review request.
 */
export function isEvidenceReviewRequest(message: string): boolean {
  const lowerMsg = message.toLowerCase();
  return [
    "review document", "check document", "validate evidence", "assess document",
    "review this", "is this valid", "does this meet", "eudr evidence",
  ].some((kw) => lowerMsg.includes(kw));
}

/**
 * Route a user message to the appropriate AI specialist mode.
 */
export function routeToSpecialist(message: string): "dds" | "evidence_review" | "workflow" | "copilot" {
  if (isDdsGenerationRequest(message)) return "dds";
  if (isEvidenceReviewRequest(message)) return "evidence_review";
  const lowerMsg = message.toLowerCase();
  if (["workflow", "approval", "step", "assign", "approve", "reject", "review process"].some((kw) => lowerMsg.includes(kw))) {
    return "workflow";
  }
  return "copilot";
}

// ─── EUDR Knowledge Base ─────────────────────────────────────────────────

/**
 * Static EUDR regulation reference used to enrich AI prompts.
 * Sourced from EU Regulation 2023/1115.
 */
export const EUDR_KNOWLEDGE_BASE = {
  enforcementDate: "30 December 2026 (large operators); 30 June 2027 (small operators)",
  regulationName: "EU Regulation 2023/1115 on deforestation-free products",
  coveredCommodities: [
    "Cattle", "Cocoa", "Coffee", "Palm oil", "Soya", "Wood",
    "Rubber", "Charcoal", "Printed paper products", "Derived products",
  ],
  eudrRiskLevels: {
    negligible: "Products from countries or regions with negligible deforestation risk — simplified due diligence",
    standard: "Standard risk — full due diligence required (evidence collection, risk assessment, risk mitigation)",
    high: "High risk — enhanced due diligence + third-party verification",
  },
  keyArticles: {
    "Article 3": "Prohibition — no products that are not deforestation-free allowed on EU market",
    "Article 4": "Obligations for operators — DDS must be filed before placing products on market",
    "Article 8": "Due diligence — information collection, risk assessment, risk mitigation steps",
    "Article 9": "Information requirements — geolocation, volume, production date, supply chain data",
    "Article 10": "Risk assessment — country benchmarking, land use change data, third-party verification",
    "Article 11": "Risk mitigation — additional information, independent audits, capacity building",
    "Article 16": "TRACES NT — digital DDS submission system operated by European Commission",
  },
  requiredEvidenceTypes: [
    "Geolocation data (GPS coordinates or polygon of production area)",
    "Production date or harvest period",
    "Volume or quantity",
    "Country/region of origin",
    "Supply chain documentation",
    "Certification or sustainability standard (RSPO, FSC, Rainforest Alliance, etc.)",
    "Land title or legal land use documentation",
    "Third-party audit report (for high-risk)",
  ],
  penalties: "Up to 4% of annual EU turnover or €150,000 for serious infringements",
} as const;

/**
 * Parse inline citation markers from AI response text.
 * Converts [Name](supplier:ID) → CopilotCitation objects
 */
export function parseCitations(text: string): {
  cleanText: string;
  citations: CopilotCitation[];
} {
  const citations: CopilotCitation[] = [];
  const cleanText = text.replace(
    /\[([^\]]+)\]\((supplier|plot|evidence|report):([^)]+)\)/g,
    (_, name, type, id) => {
      const urlMap: Record<string, string> = {
        supplier: `/suppliers/${id}`,
        plot: `/plots?highlight=${id}`,
        evidence: `/evidence?highlight=${id}`,
        report: `/reports/${id}`,
      };

      citations.push({
        entityType: type as CopilotCitation["entityType"],
        entityId: id,
        entityName: name,
        relevantField: "general",
        url: urlMap[type] ?? `/${type}/${id}`,
      });

      return `[${name}↗]`;
    }
  );

  return { cleanText, citations };
}

/**
 * Deterministic Copilot answer (LLM-free fallback) — V19 customer-facing rewrite.
 *
 * When both providers are unavailable, the Copilot still answers from the unified
 * WorkspaceInsights layer. The voice is a calm, confident analyst talking to an
 * executive: answer first, plain language, grounded in real figures, ending with
 * the single most useful next step. No report headers, no internal/system wording,
 * no "temporarily unavailable" disclaimers, no reasoning chains. Supplier mentions
 * use [Name](supplier:ID) so the citation chips still render.
 */
export function buildDeterministicCopilotAnswer(
  message: string,
  insights: WorkspaceInsights,
  history?: Array<{ role: string; content: string }>,
): string {
  const intent = detectCopilotIntent(message, history);
  const { readiness, risk, evidence, dds, forecast, nextBestActions, suppliers, executive } = insights;
  const at90 = forecast.readiness.find((p) => p.horizonDays === 90);
  const cite = (s: { supplierId: string; supplierName: string }) => `[${s.supplierName}](supplier:${s.supplierId})`;
  const top = nextBestActions[0];
  const nextStep = top
    ? `The best place to start is to ${top.title.replace(/^[A-Z]/, (c) => c.toLowerCase())} — ${top.cta.toLowerCase()}.`
    : "You're in good shape, so the main thing now is keeping your evidence current as the deadline approaches.";

  // Brand-new / empty workspace — warm onboarding, no zeros-in-prose.
  if (suppliers.total === 0) {
    return `Your workspace is just getting started, so there isn't any supplier data to analyse yet. Once you add a few suppliers and upload their evidence, I can track your EUDR readiness, flag the riskiest suppliers, and tell you exactly what to fix next. Adding your first supplier is the place to begin.`;
  }

  if (intent === "plan") {
    const target = Math.min(100, Number((message.match(/(\d{2,3})\s*%/) ?? [])[1] ?? 90));
    const drags = executive.topRisks.map((r) => r.label.toLowerCase()).slice(0, 2).join(" and ");
    const steps = nextBestActions.slice(0, 3).map((a, i) => `${i + 1}. ${a.title} — ${a.cta.toLowerCase()}${a.estimatedReadinessGain > 0 ? ` (about +${a.estimatedReadinessGain} points)` : ""}`).join("\n");
    return `You're at ${readiness.score}% readiness today (Grade ${readiness.grade}), with ${readiness.daysToDeadline} days until the EUDR deadline, so reaching ${target}% is achievable${drags ? ` — the main things holding you back are ${drags}` : ""}.\n\nThe work that moves the needle most, in order:\n${steps || "You've cleared the high-impact gaps; keep evidence current."}\n\nFinish those and you're on track for roughly ${at90?.recommendedActions ?? "?"}% within 90 days, versus about ${at90?.doNothing ?? "?"}% if nothing changes.`;
  }

  if (intent === "prioritize") {
    const s = suppliers.spotlight[0];
    const supplierLine = s ? ` On the supplier side, ${cite(s)} needs the most attention right now — its health is ${s.scores.health}/100 and the priority is to ${(s.recommendations[0]?.title ?? "review its evidence").replace(/^[A-Z]/, (c) => c.toLowerCase())}.` : "";
    return top
      ? `Start with ${top.title.replace(/^[A-Z]/, (c) => c.toLowerCase())}${top.estimatedReadinessGain > 0 ? `, which should lift readiness by about ${top.estimatedReadinessGain} points` : ""}. ${top.description}${supplierLine}`
      : `You're in good standing, so there's nothing urgent to prioritise — just keep your documents current as the deadline approaches.${supplierLine}`;
  }

  if (intent === "simplify") {
    return `In short: you're ${readiness.score}% ready with ${readiness.daysToDeadline} days to go, so you're ${forecast.willMeetDeadline ? "on track" : "behind where you'll want to be"}. ${nextStep}`;
  }

  switch (intent) {
    case "readiness":
      return `You're at ${readiness.score}% readiness (Grade ${readiness.grade}), with ${readiness.daysToDeadline} days until the EUDR deadline. ${executive.topRisks.length ? `The main drag is ${executive.topRisks.map((r) => r.label.toLowerCase()).slice(0, 2).join(" and ")}.` : "Nothing major is holding you back."} At your current pace you'll reach about ${at90?.currentPace ?? "?"}% in 90 days; finishing the recommended work would get you closer to ${at90?.recommendedActions ?? "?"}%. ${nextStep}`;
    case "suppliers": {
      const spotlight = suppliers.spotlight.slice(0, 3).map(cite).join(", ");
      return `You're tracking ${suppliers.total} supplier${suppliers.total === 1 ? "" : "s"}, and ${risk.highRiskCount} of them carry high risk right now. ${spotlight ? `The ones that need attention first are ${spotlight}.` : ""} ${risk.criticalPath.length ? `${risk.criticalPath[0].name} is your critical path — clearing its gaps will have the biggest knock-on effect.` : nextStep}`;
    }
    case "evidence": {
      const f = evidence.topFindings[0];
      return `Your evidence quality is averaging ${evidence.averageOverall}/100 across ${evidence.documentCount} document${evidence.documentCount === 1 ? "" : "s"}${evidence.expiredCount > 0 ? `, and ${evidence.expiredCount} ${evidence.expiredCount === 1 ? "document has" : "documents have"} expired` : ""}. ${f ? `The most common gap is ${f.message.replace(/^[A-Z]/, (c) => c.toLowerCase())} — ${f.improvement.replace(/^[A-Z]/, (c) => c.toLowerCase())}` : "Coverage looks healthy overall."} ${evidence.expiredCount > 0 ? "Renewing the expired documents first will raise the score fastest." : ""}`;
    }
    case "plots":
      return `Your overall risk sits at ${risk.overallScore}/100 (${risk.overallTier}), with ${risk.highRiskCount} high-risk supplier${risk.highRiskCount === 1 ? "" : "s"}. ${risk.topFactors.length ? `The biggest contributors are ${risk.topFactors.slice(0, 2).map((f) => f.name.toLowerCase()).join(" and ")}.` : ""} If nothing changes, ${forecast.narrative.doNothing}`;
    case "reports":
      return `${dds.ready} of ${suppliers.total} supplier${suppliers.total === 1 ? "" : "s"} ${dds.ready === 1 ? "is" : "are"} ready for a Due Diligence Statement, and readiness across all suppliers averages ${dds.totalScore}%. ${dds.ready > 0 ? "You can generate DDS drafts for the ready ones now." : "None have cleared the threshold yet — closing the evidence and plot gaps will get the first ones there."} ${nextStep}`;
    case "deadline":
      return `${forecast.narrative.currentPace} ${forecast.narrative.recommended} You're projected to reach ${forecast.projectedReadinessAtDeadline}% by the deadline, which puts you ${forecast.willMeetDeadline ? "on track" : "at risk of missing it"}. ${nextStep}`;
    case "action": {
      const steps = nextBestActions.slice(0, 3).map((a, i) => `${i + 1}. ${a.title} — ${a.cta.toLowerCase()}${a.estimatedReadinessGain > 0 ? ` (about +${a.estimatedReadinessGain} points)` : ""}`).join("\n");
      return steps ? `Here's where I'd focus next:\n${steps}` : "You're all caught up — keep your evidence current and you'll hold your position.";
    }
    default:
      return `${executive.headline} ${executive.topRisks.length ? `Your biggest risks are ${executive.topRisks.map((r) => r.label.toLowerCase()).join(", ")}` : "Nothing major is at risk"}${executive.topOpportunities.length ? `, and your best opportunities are ${executive.topOpportunities.map((o) => o.label.toLowerCase()).join(", ")}` : ""}. ${nextStep}`;
  }
}

/**
 * Intent detection with conversational follow-up resolution. When a message is a
 * short follow-up referencing a prior turn ("which one?", "what about evidence?",
 * "explain it simply"), the topic is resolved from conversation history so the
 * deterministic brain understands references without repeated context.
 */
export function detectCopilotIntent(message: string, history?: Array<{ role: string; content: string }>): string {
  const lower = message.toLowerCase().trim();

  if (/\b(plan|roadmap|step[- ]?by[- ]?step)\b/.test(lower) || /\bhow (do|can|should) i\b.*\b(reach|get to|hit|achieve|improve|increase)\b/.test(lower) || /\b(reach|get to|hit)\b.*\d{1,3}\s*%/.test(lower)) {
    return "plan";
  }
  if (/\b(prioriti[sz]e|which one|what first|where (do|should) i start|most important|start with|first step|top priority)\b/.test(lower)) {
    return "prioritize";
  }
  if (/\b(explain|put|say).*(simpl|plain|layman)|in plain (terms|english)|\beli5\b|\btl;?dr\b|\bsimpler\b/.test(lower)) {
    return "simplify";
  }

  const direct = classifyQuery(message);
  if (direct !== "general") return direct;

  // Follow-up: short, reference-laden message → inherit topic from last turn.
  const isFollowUp = lower.split(/\s+/).length <= 6 && /\b(it|that|this|those|them|they|one|ones|him|her|these)\b/.test(lower);
  if (isFollowUp && history && history.length > 0) {
    for (let i = history.length - 1; i >= 0; i -= 1) {
      const prior = classifyQuery(history[i].content);
      if (prior !== "general") return prior;
    }
  }
  return "general";
}

/**
 * Detect contextual query type to choose the best retrieval strategy.
 */
export function classifyQuery(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("score") || lower.includes("readiness") || lower.includes("grade")) return "readiness";
  if (lower.includes("supplier") || lower.includes("vendor")) return "suppliers";
  if (lower.includes("document") || lower.includes("evidence") || lower.includes("missing")) return "evidence";
  if (lower.includes("plot") || lower.includes("risk") || lower.includes("deforest")) return "plots";
  if (lower.includes("audit") || lower.includes("report") || lower.includes("dds")) return "reports";
  if (lower.includes("deadline") || lower.includes("eudr") || lower.includes("day")) return "deadline";
  if (lower.includes("what") && lower.includes("do")) return "action";
  return "general";
}
