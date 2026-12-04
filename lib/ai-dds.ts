/**
 * AI Due Diligence Statement (DDS) Generator
 *
 * Generates EUDR-compliant DDS narrative text using OpenAI.
 * The output is a structured JSON object with sections that map to the
 * EUDR Article 4 DDS requirements.
 *
 * Used by:
 * - app/api/reports/route.ts (board/EUDR report generation)
 * - app/dds/review/page.tsx (human review gate before finalization)
 */

import type { WorkspaceData } from "@/lib/workspace-data";
import { chatWithFailover } from "@/lib/ai-chat";

export type DDSNarrative = {
  operatorName: string;
  reportingPeriod: string;
  overallStatement: string;     // 2-3 sentences: overall compliance posture
  overview: string;             // Executive overview paragraph
  keyFindings: string[];        // 3-5 bullet findings
  recommendedActions: string[]; // 3-5 prioritized action items
  supplierSummary: string;      // Paragraph about supply base
  evidenceSummary: string;      // Paragraph about evidence quality
  riskAssessment: string;       // Paragraph about identified risks
  mitigationMeasures: string;   // Paragraph about mitigations in place
  certificationStatement: string; // Legal certification paragraph
  metrics: Array<{ label: string; value: string }>;
  generatedAt: string;
  aiModel: string;
  promptVersion: string;
};

const PROMPT_VERSION = "dds-narrative-v1";

const EUDR_SYSTEM_PROMPT = `You are an expert in EU Deforestation Regulation (EUDR) compliance documentation.
You generate professional, legally precise Due Diligence Statement narratives for enterprise commodity traders and processors.
Your output must follow EUDR Regulation (EU) 2023/1115 Article 4 requirements.
Write in formal, third-person business English. Be precise, factual, and based only on the data provided.
Never fabricate statistics. If data is missing, state "data not available" rather than inventing figures.`;

/**
 * Generate a full DDS narrative from workspace compliance data.
 * Returns structured sections that can be rendered into PDF reports.
 */
export async function generateDDSNarrative(data: WorkspaceData): Promise<DDSNarrative> {
  const eudrDeadline = new Date("2026-12-30");
  const daysRemaining = Math.max(0, Math.ceil((eudrDeadline.getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
  const highRiskSuppliers = data.suppliers.filter(s => s.risk === "High" || s.risk === "Critical");
  const readiness = data.metrics.workspaceReadiness;
  const reportingYear = new Date().getFullYear();

  const prompt = `Generate a EUDR Due Diligence Statement narrative for the following workspace data.
Return ONLY valid JSON matching the exact schema below — no markdown, no explanation.

WORKSPACE DATA:
- Organization: the operator
- Evidence Readiness: ${readiness}%
- Total Suppliers: ${data.suppliers.length}
- High-Risk Suppliers: ${highRiskSuppliers.length} (${highRiskSuppliers.map(s => s.name).slice(0, 5).join(", ")}${highRiskSuppliers.length > 5 ? " and others" : ""})
- Mapped Plots: ${data.plots.length}
- Evidence Documents: ${data.documents.length}
- Audit Packs Generated: ${data.reports.length}
- Days to EUDR Deadline: ${daysRemaining}
- Top Source Countries: ${[...new Set(data.suppliers.map(s => s.country))].slice(0, 5).join(", ")}
- Commodities: ${[...new Set(data.suppliers.map(s => s.commodity))].slice(0, 5).join(", ")}

REQUIRED JSON SCHEMA:
{
  "overallStatement": "2-3 sentence factual summary of compliance posture",
  "overview": "2 paragraph executive overview (200 words)",
  "keyFindings": ["finding 1", "finding 2", "finding 3", "finding 4"],
  "recommendedActions": ["action 1", "action 2", "action 3"],
  "supplierSummary": "1 paragraph about supply base coverage and verification status",
  "evidenceSummary": "1 paragraph about evidence document quality and coverage gaps",
  "riskAssessment": "1 paragraph about identified deforestation risks by country/commodity",
  "mitigationMeasures": "1 paragraph about mitigation measures implemented",
  "certificationStatement": "Legal certification paragraph (operator declares compliance under Article 4(2))"
}`;

  let result: Partial<DDSNarrative> = {};

  try {
    // OpenAI → Groq failover; on total failure, fall back to the template below.
    const { content } = await chatWithFailover(
      "briefing",
      [
        { role: "system", content: EUDR_SYSTEM_PROMPT },
        { role: "user", content: prompt },
      ],
      { json: true },
    );
    result = JSON.parse(content);
  } catch {
    // Fallback to template-based generation if all providers fail
    result = generateTemplateDDS(data);
  }

  return {
    operatorName: "Operator",
    reportingPeriod: `Q${Math.ceil((new Date().getMonth() + 1) / 3)} ${reportingYear}`,
    overallStatement: result.overallStatement ?? generateFallbackStatement(data),
    overview: result.overview ?? `This Due Diligence Statement has been prepared in accordance with EU Regulation 2023/1115 (EUDR). The operator has undertaken systematic evidence collection and supply chain mapping across ${data.suppliers.length} registered suppliers.`,
    keyFindings: result.keyFindings ?? generateFallbackFindings(data),
    recommendedActions: result.recommendedActions ?? generateFallbackActions(data),
    supplierSummary: result.supplierSummary ?? `The supply base comprises ${data.suppliers.length} registered suppliers spanning ${[...new Set(data.suppliers.map(s => s.country))].length} source countries.`,
    evidenceSummary: result.evidenceSummary ?? `Evidence documentation has been collected for ${readiness}% of the supply base. ${data.documents.length} evidence documents are currently registered in the system.`,
    riskAssessment: result.riskAssessment ?? `Risk assessment identified ${highRiskSuppliers.length} high-risk suppliers requiring priority intervention.`,
    mitigationMeasures: result.mitigationMeasures ?? "Mitigation measures include supplier portal documentation requests, evidence review workflows, and continuous monitoring via Global Forest Watch deforestation alerts.",
    certificationStatement: result.certificationStatement ?? `The operator hereby certifies that, based on the due diligence system established under Article 4 of Regulation (EU) 2023/1115, the commodities and products described herein have been produced on land that has not been subject to deforestation after December 31, 2020, to the best of the operator's knowledge as supported by the evidence documentation recorded in this system.`,
    metrics: [
      { label: "Evidence Readiness", value: `${readiness}%` },
      { label: "Suppliers Covered", value: String(data.suppliers.length) },
      { label: "Plots Mapped", value: String(data.plots.length) },
      { label: "Documents Reviewed", value: String(data.documents.length) },
    ],
    generatedAt: new Date().toISOString(),
    aiModel: "Terravyr AI",
    promptVersion: PROMPT_VERSION,
  };
}

/**
 * Generate executive summary for PDF reports (shorter form).
 */
export async function generateExecutiveSummary(data: WorkspaceData): Promise<{
  overview: string;
  keyFindings: string[];
  recommendedActions: string[];
  metrics: Array<{ label: string; value: string }>;
}> {
  const dds = await generateDDSNarrative(data);
  return {
    overview: dds.overallStatement + " " + dds.overview.slice(0, 300),
    keyFindings: dds.keyFindings,
    recommendedActions: dds.recommendedActions,
    metrics: dds.metrics,
  };
}

// ─── Template fallbacks (when AI unavailable) ─────────────────────────────

function generateFallbackStatement(data: WorkspaceData): string {
  const r = data.metrics.workspaceReadiness;
  const tier = r >= 80 ? "strong" : r >= 60 ? "moderate" : "early-stage";
  return `The operator has achieved ${tier} EUDR compliance readiness at ${r}% evidence coverage across ${data.suppliers.length} registered suppliers. Systematic due diligence has been conducted in accordance with EU Regulation 2023/1115 requirements.`;
}

function generateFallbackFindings(data: WorkspaceData): string[] {
  const findings: string[] = [];
  const r = data.metrics.workspaceReadiness;
  const highRisk = data.suppliers.filter(s => s.risk === "High" || s.risk === "Critical").length;

  findings.push(`Evidence readiness stands at ${r}% — ${r >= 80 ? "above" : "below"} the recommended 80% threshold for EUDR compliance.`);
  if (highRisk > 0) findings.push(`${highRisk} supplier${highRisk > 1 ? "s" : ""} classified as high-risk require priority evidence collection and verification.`);
  findings.push(`${data.plots.length} production plots have been registered and mapped within the traceability system.`);
  findings.push(`${data.documents.length} evidence documents have been submitted and processed through AI-assisted review.`);
  return findings;
}

function generateFallbackActions(data: WorkspaceData): string[] {
  const actions: string[] = [];
  const r = data.metrics.workspaceReadiness;

  if (r < 80) actions.push(`Increase evidence coverage from ${r}% to 80% minimum by prioritizing document requests to low-coverage suppliers.`);
  const noPlots = data.suppliers.filter(s => s.plots === 0).length;
  if (noPlots > 0) actions.push(`Map production plots for ${noPlots} supplier${noPlots > 1 ? "s" : ""} currently without geolocation data.`);
  actions.push("Review and validate all pending evidence documents flagged for manual review.");
  return actions;
}

function generateTemplateDDS(data: WorkspaceData): Partial<DDSNarrative> {
  return {
    overallStatement: generateFallbackStatement(data),
    keyFindings: generateFallbackFindings(data),
    recommendedActions: generateFallbackActions(data),
  };
}
