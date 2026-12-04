/**
 * Evidence Intelligence Engine (V7 Phase 1 — AI Evidence Reviewer).
 *
 * Scores every evidence document across six real dimensions and produces concrete,
 * data-derived findings ("Document expired 124 days ago", "Certification not
 * detected", "Missing GPS metadata") plus improvement guidance. All scores are
 * DETERMINISTIC and computed from real document fields (status, AI confidence,
 * expiry/lifecycle, extracted-field gaps, type) — no fabricated values, no model
 * calls. This is the engine behind evidence quality badges, supplier intelligence,
 * and the dashboard/Copilot evidence explanations.
 */

export type EvidenceDimension =
  | "quality"
  | "freshness"
  | "completeness"
  | "compliance"
  | "trust"
  | "risk";

export type EvidenceScoreBreakdown = {
  quality: number;       // 0-100, extraction confidence + validation
  freshness: number;     // 0-100, expiry / lifecycle / age
  completeness: number;  // 0-100, required EUDR fields present
  compliance: number;    // 0-100, satisfies EUDR evidence category + valid + current
  trust: number;         // 0-100, authenticity signals
  risk: number;          // 0-100, HIGHER = more risk (inverse composite)
  overall: number;       // 0-100, weighted composite (excludes risk)
};

export type EvidenceFindingSeverity = "critical" | "warning" | "info";

export type EvidenceFinding = {
  dimension: EvidenceDimension;
  severity: EvidenceFindingSeverity;
  message: string;      // human-readable reason the score was assigned
  improvement: string;  // how to improve it
};

export type EvidenceQualityLabel = "Excellent" | "Good" | "Needs improvement" | "Poor";

export type EvidenceIntelligence = {
  documentId: string;
  title: string;
  type: string;
  status: string;
  scores: EvidenceScoreBreakdown;
  label: EvidenceQualityLabel;
  findings: EvidenceFinding[];
  /** Projected workspace-readiness gain (pp) if the top issue on this doc is fixed. */
  estimatedReadinessGain: number;
};

export type EvidenceDocInput = {
  id: string;
  title: string;
  type: string;
  status: string;                 // raw enum or labeled
  confidence: number;             // 0-100 AI extraction confidence
  expiresAt?: Date | string | null;
  lifecycleState?: string | null; // active | expiring | expired | retained
  missing?: string[];             // extracted "missingEvidence" fields
  createdAt?: Date | string | null;
  updatedAt?: Date | string | null;
};

// Required EUDR evidence fields by document category (Article 9). Used for the
// completeness dimension. Keyed by keyword match against the document type.
const REQUIRED_FIELDS: Array<{ match: RegExp; category: string; fields: string[] }> = [
  { match: /cert|rspo|fsc|rainforest|organic/i, category: "certification", fields: ["issuer", "expiry date", "certified area", "scheme"] },
  { match: /land|title|deed|ownership|tenure/i, category: "land title", fields: ["owner", "parcel/boundary", "area", "registry"] },
  { match: /geo|gps|coordinate|polygon|boundary|map/i, category: "geolocation", fields: ["coordinates", "boundary", "area"] },
  { match: /declaration|self|statement/i, category: "declaration", fields: ["signatory", "commodity", "origin country", "date"] },
  { match: /invoice|transport|shipment|bill|delivery|packing/i, category: "transport", fields: ["date", "quantity", "origin", "destination"] },
];

function normalizeStatus(status: string): "validated" | "extracted" | "uploaded" | "needs_review" | "rejected" | "other" {
  const s = status.toLowerCase().replace(/\s+/g, "_");
  if (s.includes("validat")) return "validated";
  if (s.includes("extract")) return "extracted";
  if (s.includes("reject")) return "rejected";
  if (s.includes("review") || s.includes("needs")) return "needs_review";
  if (s.includes("upload")) return "uploaded";
  return "other";
}

function toDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function daysBetween(a: Date, b: Date): number {
  return Math.round((a.getTime() - b.getTime()) / (1000 * 60 * 60 * 24));
}

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

function requiredFieldsFor(type: string): { category: string; fields: string[] } | null {
  for (const r of REQUIRED_FIELDS) {
    if (r.match.test(type)) return { category: r.category, fields: r.fields };
  }
  return null;
}

/**
 * Score one evidence document. Pure + deterministic.
 */
export function scoreEvidenceDocument(doc: EvidenceDocInput, now: Date = new Date()): EvidenceIntelligence {
  const findings: EvidenceFinding[] = [];
  const status = normalizeStatus(doc.status);
  const confidence = Number.isFinite(doc.confidence) ? Math.max(0, Math.min(100, doc.confidence)) : 0;
  const expiresAt = toDate(doc.expiresAt);
  const createdAt = toDate(doc.createdAt);
  const missing = Array.isArray(doc.missing) ? doc.missing : [];

  // ── Quality: AI confidence + validation status ──────────────────────────
  let quality = confidence * 0.7;
  if (status === "validated") quality += 30;
  else if (status === "extracted") quality += 18;
  else if (status === "needs_review") quality += 6;
  else if (status === "rejected") quality = Math.min(quality, 25);
  quality = clamp(quality);
  if (confidence < 50 && status !== "validated") {
    findings.push({
      dimension: "quality",
      severity: "warning",
      message: `Low AI extraction confidence (${confidence}%) — content may be unclear or unreadable.`,
      improvement: "Re-upload a higher-resolution scan or a machine-readable PDF, then re-run extraction.",
    });
  }
  if (status === "rejected") {
    findings.push({
      dimension: "quality",
      severity: "critical",
      message: "Document was rejected during review.",
      improvement: "Replace with a valid document that meets EUDR evidence requirements.",
    });
  } else if (status === "uploaded" || status === "needs_review") {
    findings.push({
      dimension: "quality",
      severity: "info",
      message: "Document is awaiting validation.",
      improvement: "Review the AI extraction and mark the document validated to raise its quality score.",
    });
  }

  // ── Freshness: expiry / lifecycle / age ─────────────────────────────────
  let freshness: number;
  const lifecycle = (doc.lifecycleState ?? "").toLowerCase();
  if (expiresAt) {
    const daysToExpiry = daysBetween(expiresAt, now);
    if (daysToExpiry < 0) {
      freshness = 0;
      findings.push({
        dimension: "freshness",
        severity: "critical",
        message: `Document expired ${Math.abs(daysToExpiry)} days ago.`,
        improvement: "Request a renewed/current version from the supplier to restore compliance.",
      });
    } else if (daysToExpiry <= 30) {
      freshness = 45;
      findings.push({
        dimension: "freshness",
        severity: "warning",
        message: `Document expires in ${daysToExpiry} days.`,
        improvement: "Request a renewal now to avoid a coverage gap before the EUDR deadline.",
      });
    } else if (daysToExpiry <= 90) {
      freshness = 75;
    } else {
      freshness = 95;
    }
  } else if (lifecycle === "expired") {
    freshness = 0;
    findings.push({ dimension: "freshness", severity: "critical", message: "Document marked expired.", improvement: "Upload a current version." });
  } else if (createdAt) {
    // No explicit expiry — decay by age (certifications typically valid ~1 year).
    const ageDays = daysBetween(now, createdAt);
    freshness = ageDays > 730 ? 40 : ageDays > 365 ? 65 : 90;
    if (ageDays > 365) {
      findings.push({
        dimension: "freshness",
        severity: "info",
        message: `Document is ${Math.round(ageDays / 30)} months old with no recorded expiry date.`,
        improvement: "Add an expiry date or confirm the document is still valid for the current reporting period.",
      });
    }
  } else {
    freshness = 70;
  }

  // ── Completeness: required EUDR fields present ───────────────────────────
  const req = requiredFieldsFor(doc.type);
  let completeness: number;
  if (req) {
    const missingLower = missing.map((m) => m.toLowerCase());
    const missingRequired = req.fields.filter((f) =>
      missingLower.some((m) => m.includes(f.split("/")[0]) || f.includes(m)),
    );
    const present = req.fields.length - missingRequired.length;
    completeness = clamp((present / req.fields.length) * 100);
    if (missingRequired.length > 0) {
      findings.push({
        dimension: "completeness",
        severity: missingRequired.length >= req.fields.length / 2 ? "warning" : "info",
        message: `Missing ${req.category} field(s): ${missingRequired.join(", ")}.`,
        improvement: `Provide the missing ${req.category} field(s) or upload a complete ${req.category} document.`,
      });
    }
  } else {
    // Unknown category — base completeness on whether any fields are flagged missing.
    completeness = missing.length === 0 ? 80 : clamp(80 - missing.length * 12);
    if (missing.length > 0) {
      findings.push({
        dimension: "completeness",
        severity: "info",
        message: `${missing.length} expected field(s) not detected: ${missing.slice(0, 4).join(", ")}.`,
        improvement: "Upload a document that includes the missing fields, or supplement with an additional document.",
      });
    }
  }
  // Geolocation-specific surfacing (a top EUDR requirement).
  if (req?.category === "geolocation" && completeness < 60) {
    findings.push({
      dimension: "completeness",
      severity: "warning",
      message: "Missing GPS metadata / boundary coordinates.",
      improvement: "Attach GPS coordinates or a GeoJSON polygon for the production area.",
    });
  }

  // ── Compliance: satisfies an EUDR evidence category, valid and current ───
  let compliance = 50;
  if (req) compliance += 20; // recognized EUDR evidence category
  else {
    findings.push({
      dimension: "compliance",
      severity: "info",
      message: "Document type not recognized as a standard EUDR evidence category.",
      improvement: "Tag the document as a certification, land title, geolocation, or declaration where applicable.",
    });
  }
  if (status === "validated") compliance += 20;
  if (freshness === 0) compliance = Math.min(compliance, 20);
  compliance = clamp(compliance * (0.5 + completeness / 200));

  // ── Trust: authenticity signals ─────────────────────────────────────────
  let trust = 40 + confidence * 0.3;
  if (status === "validated") trust += 25;
  if (status === "rejected") trust = Math.min(trust, 20);
  if (req) trust += 5;
  trust = clamp(trust);
  if (trust < 50) {
    findings.push({
      dimension: "trust",
      severity: "info",
      message: "Few authenticity signals detected (issuer, validation, recognized type).",
      improvement: "Validate the document and confirm the issuing authority to strengthen its trust score.",
    });
  }

  // ── Risk: inverse composite (higher = worse) ─────────────────────────────
  const risk = clamp(
    (freshness === 0 ? 40 : freshness <= 45 ? 22 : 0) +
      (status === "rejected" ? 30 : status === "needs_review" || status === "uploaded" ? 12 : 0) +
      (confidence < 50 ? 15 : 0) +
      (100 - completeness) * 0.18,
  );

  // ── Overall (weighted; excludes risk) ────────────────────────────────────
  const overall = clamp(
    quality * 0.3 + completeness * 0.25 + freshness * 0.2 + compliance * 0.15 + trust * 0.1,
  );

  const label: EvidenceQualityLabel =
    overall >= 85 ? "Excellent" : overall >= 70 ? "Good" : overall >= 50 ? "Needs improvement" : "Poor";

  // Estimated readiness gain: a validated, complete, current doc materially lifts a
  // supplier's evidence coverage. Approximate the per-document contribution.
  const headroom = 100 - overall;
  const estimatedReadinessGain = Math.round((headroom / 100) * 4 * 10) / 10; // up to ~4pp per doc

  return {
    documentId: doc.id,
    title: doc.title,
    type: doc.type,
    status: doc.status,
    scores: { quality, freshness, completeness, compliance, trust, risk, overall },
    label,
    findings: findings.sort((a, b) => severityRank(a.severity) - severityRank(b.severity)).slice(0, 5),
    estimatedReadinessGain,
  };
}

function severityRank(s: EvidenceFindingSeverity): number {
  return s === "critical" ? 0 : s === "warning" ? 1 : 2;
}

export type EvidenceIntelligenceSummary = {
  documentCount: number;
  averageOverall: number;
  averageRisk: number;
  distribution: { excellent: number; good: number; needsImprovement: number; poor: number };
  expiredCount: number;
  topFindings: EvidenceFinding[];
};

/**
 * Aggregate document intelligence into a supplier/workspace-level summary.
 */
export function summarizeEvidenceIntelligence(
  docs: EvidenceDocInput[],
  now: Date = new Date(),
): { items: EvidenceIntelligence[]; summary: EvidenceIntelligenceSummary } {
  const items = docs.map((d) => scoreEvidenceDocument(d, now));
  const n = items.length;
  const distribution = { excellent: 0, good: 0, needsImprovement: 0, poor: 0 };
  let overallSum = 0;
  let riskSum = 0;
  let expiredCount = 0;
  const findingCounts = new Map<string, { finding: EvidenceFinding; count: number }>();

  for (const item of items) {
    overallSum += item.scores.overall;
    riskSum += item.scores.risk;
    if (item.scores.freshness === 0) expiredCount += 1;
    if (item.label === "Excellent") distribution.excellent += 1;
    else if (item.label === "Good") distribution.good += 1;
    else if (item.label === "Needs improvement") distribution.needsImprovement += 1;
    else distribution.poor += 1;
    for (const f of item.findings) {
      const key = `${f.dimension}:${f.severity}:${f.improvement}`;
      const existing = findingCounts.get(key);
      if (existing) existing.count += 1;
      else findingCounts.set(key, { finding: f, count: 1 });
    }
  }

  const topFindings = Array.from(findingCounts.values())
    .sort((a, b) => severityRank(a.finding.severity) - severityRank(b.finding.severity) || b.count - a.count)
    .slice(0, 5)
    .map((x) => x.finding);

  return {
    items,
    summary: {
      documentCount: n,
      averageOverall: n ? Math.round(overallSum / n) : 0,
      averageRisk: n ? Math.round(riskSum / n) : 0,
      distribution,
      expiredCount,
      topFindings,
    },
  };
}
