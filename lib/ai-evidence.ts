/**
 * AI Evidence Reviewer
 *
 * Assesses evidence document quality, completeness, and authenticity signals.
 * Used to automatically triage uploaded documents and flag issues before
 * manual reviewer time is spent.
 *
 * This is distinct from extractEvidence() in lib/ai.ts which extracts
 * structured fields. The Evidence Reviewer assesses QUALITY of the extraction.
 */

import type { ExtractionResult } from "@/lib/ai";

export type EvidenceQualityScore = {
  overallScore: number;           // 0-100
  completenessScore: number;      // 0-100: required fields present
  authenticityScore: number;      // 0-100: signals document is genuine
  recencyScore: number;           // 0-100: document is current
  relevanceScore: number;         // 0-100: document type matches commodity
  flags: EvidenceFlag[];
  recommendation: "approve" | "review" | "reject";
  reviewReason: string;
};

export type EvidenceFlag = {
  type: "missing_field" | "low_confidence" | "expired" | "type_mismatch" | "authenticity_signal" | "imprecise_value";
  field?: string;
  message: string;
  severity: "critical" | "warning" | "info";
};

// Evidence types required per EUDR commodity
const REQUIRED_EVIDENCE_BY_COMMODITY: Record<string, string[]> = {
  "Palm Oil":   ["Forest Certificate", "Plantation Map", "Land Title", "Environmental Permit"],
  "Cocoa":      ["Forest Certificate", "Farm Registration", "GPS Coordinates"],
  "Coffee":     ["Farm Registration", "GPS Coordinates", "Certificate of Origin"],
  "Soy":        ["Forest Certificate", "Land Title", "Deforestation-Free Declaration"],
  "Beef":       ["Slaughterhouse Certificate", "Traceability Records", "Land Use Certificate"],
  "Wood":       ["Chain of Custody Certificate", "Forest Management Plan", "Harvesting License"],
  "Rubber":     ["Plantation Map", "Land Title", "Forest Certificate"],
  "default":    ["Forest Certificate", "GPS Coordinates"],
};

const AUTHENTICITY_POSITIVE_SIGNALS = [
  "certification number", "certification body", "valid until", "expiry",
  "registration number", "official seal", "government registry",
  "third party audit", "accredited", "verified by",
];

const AUTHENTICITY_NEGATIVE_SIGNALS = [
  "approximate", "estimated", "informal", "unverified",
  "unable to confirm", "not found", "unclear",
];

/**
 * Score an evidence document based on its AI extraction result.
 */
export function scoreEvidenceDocument(params: {
  extraction: ExtractionResult;
  commodity?: string;
  uploadedAt: Date;
  expiresAt?: Date | null;
}): EvidenceQualityScore {
  const { extraction, commodity, uploadedAt, expiresAt } = params;
  const flags: EvidenceFlag[] = [];

  // 1. Completeness score — based on extraction confidence and field coverage
  const verifiedFields = extraction.evidenceFields.filter(f => f.status === "verified").length;
  const totalFields = extraction.evidenceFields.length;
  const missingFields = extraction.missingEvidence ?? [];

  const fieldCoverage = totalFields > 0 ? (verifiedFields / totalFields) * 100 : 50;
  const missingPenalty = Math.min(missingFields.length * 10, 40);
  const completenessScore = Math.max(0, Math.round(fieldCoverage - missingPenalty));

  missingFields.forEach(field => {
    flags.push({
      type: "missing_field",
      field,
      message: `Required field "${field}" not found in document`,
      severity: "critical",
    });
  });

  // 2. Authenticity score — signals in extracted text
  const allValues = extraction.evidenceFields.map(f => f.value.toLowerCase()).join(" ");
  const summary = (extraction.summary ?? "").toLowerCase();
  const fullText = allValues + " " + summary;

  const positiveSignals = AUTHENTICITY_POSITIVE_SIGNALS.filter(sig => fullText.includes(sig));
  const negativeSignals = AUTHENTICITY_NEGATIVE_SIGNALS.filter(sig => fullText.includes(sig));

  const authenticityScore = Math.max(0, Math.min(100,
    50 + positiveSignals.length * 8 - negativeSignals.length * 12
  ));

  negativeSignals.forEach(sig => {
    flags.push({
      type: "authenticity_signal",
      message: `Document contains uncertain language: "${sig}"`,
      severity: "warning",
    });
  });

  // 3. Recency score — how old is the document?
  const now = new Date();
  const ageMonths = (now.getTime() - uploadedAt.getTime()) / (1000 * 60 * 60 * 24 * 30);
  let recencyScore: number;
  if (expiresAt && expiresAt < now) {
    recencyScore = 0;
    flags.push({
      type: "expired",
      message: `Document expired on ${expiresAt.toLocaleDateString()}`,
      severity: "critical",
    });
  } else if (ageMonths > 36) {
    recencyScore = 20;
    flags.push({
      type: "low_confidence",
      message: `Document is ${Math.floor(ageMonths)} months old — may require renewal`,
      severity: "warning",
    });
  } else if (ageMonths > 18) {
    recencyScore = 60;
  } else {
    recencyScore = 100;
  }

  // 4. Relevance score — document type matches expected evidence
  const requiredTypes = commodity
    ? (REQUIRED_EVIDENCE_BY_COMMODITY[commodity] ?? REQUIRED_EVIDENCE_BY_COMMODITY.default)
    : REQUIRED_EVIDENCE_BY_COMMODITY.default;

  const docType = (extraction.documentType ?? "").toLowerCase();
  const isRelevant = requiredTypes.some(t => docType.includes(t.toLowerCase().split(" ")[0]));
  const relevanceScore = isRelevant ? 100 : 40;

  if (!isRelevant && commodity) {
    flags.push({
      type: "type_mismatch",
      message: `Document type "${extraction.documentType}" may not satisfy EUDR requirements for ${commodity}`,
      severity: "warning",
    });
  }

  // 5. Low AI confidence flag
  if ((extraction.confidence ?? 100) < 70) {
    flags.push({
      type: "low_confidence",
      message: `AI extraction confidence is ${extraction.confidence}% — manual review recommended`,
      severity: extraction.confidence < 50 ? "critical" : "warning",
    });
  }

  // Overall score (weighted)
  const overallScore = Math.round(
    completenessScore * 0.35 +
    authenticityScore * 0.25 +
    recencyScore * 0.25 +
    relevanceScore * 0.15
  );

  // Recommendation
  const hasCritical = flags.some(f => f.severity === "critical");

  let recommendation: "approve" | "review" | "reject";
  let reviewReason: string;

  if (overallScore >= 75 && !hasCritical) {
    recommendation = "approve";
    reviewReason = "Document meets quality thresholds for auto-approval.";
  } else if (overallScore < 30 || (hasCritical && flags.filter(f => f.severity === "critical").length >= 2)) {
    recommendation = "reject";
    reviewReason = "Document has critical quality issues that cannot be auto-resolved. Request replacement from supplier.";
  } else {
    recommendation = "review";
    reviewReason = hasCritical
      ? "Document has critical issues requiring manual verification."
      : "Document requires human review to confirm accuracy of extracted fields.";
  }

  return {
    overallScore,
    completenessScore,
    authenticityScore,
    recencyScore,
    relevanceScore,
    flags,
    recommendation,
    reviewReason,
  };
}

/**
 * Get a human-readable quality tier for display.
 */
export function qualityTier(score: number): { label: string; color: string } {
  if (score >= 80) return { label: "Excellent", color: "text-green-700" };
  if (score >= 65) return { label: "Good", color: "text-green-600" };
  if (score >= 50) return { label: "Fair", color: "text-yellow-600" };
  if (score >= 30) return { label: "Poor", color: "text-orange-600" };
  return { label: "Unacceptable", color: "text-red-600" };
}

/**
 * Batch score all documents for a workspace (from workspace data).
 * Returns per-supplier quality averages.
 */
export function batchScoreWorkspace(documents: Array<{
  id: string;
  supplierId: string;
  confidence: number;
  status: string;
  missing: string[];
  createdAt: string;
}>): Map<string, number> {
  const supplierScores = new Map<string, number[]>();

  for (const doc of documents) {
    const extractionForScoring: ExtractionResult = {
      documentType: "Evidence Document",
      supplier: doc.supplierId,
      commodity: "Unknown",
      confidence: doc.confidence,
      evidenceFields: [],
      summary: "",
      missingEvidence: doc.missing ?? [],
      riskAlerts: [],
    };

    const score = scoreEvidenceDocument({
      extraction: extractionForScoring,
      uploadedAt: new Date(doc.createdAt),
    });

    const existing = supplierScores.get(doc.supplierId) ?? [];
    existing.push(score.overallScore);
    supplierScores.set(doc.supplierId, existing);
  }

  const avgScores = new Map<string, number>();
  for (const [supplierId, scores] of Array.from(supplierScores.entries())) {
    avgScores.set(supplierId, Math.round(scores.reduce((a, b) => a + b, 0) / scores.length));
  }
  return avgScores;
}
