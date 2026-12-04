import { describe, expect, it } from "vitest";
import { scoreEvidenceDocument, summarizeEvidenceIntelligence } from "../../lib/evidence-intelligence";

const NOW = new Date("2026-06-23T00:00:00.000Z");

describe("scoreEvidenceDocument", () => {
  it("flags an expired document with a concrete day-count finding and zero freshness", () => {
    const result = scoreEvidenceDocument(
      {
        id: "d1", title: "RSPO Certificate", type: "Certification", status: "VALIDATED",
        confidence: 90, expiresAt: new Date("2026-02-19T00:00:00.000Z"), // 124 days before NOW
      },
      NOW,
    );
    expect(result.scores.freshness).toBe(0);
    const expiry = result.findings.find((f) => f.dimension === "freshness");
    expect(expiry?.message).toMatch(/expired 124 days ago/);
    expect(expiry?.severity).toBe("critical");
  });

  it("scores a fresh validated certification highly", () => {
    const result = scoreEvidenceDocument(
      {
        id: "d2", title: "FSC Certificate", type: "Certification", status: "VALIDATED",
        confidence: 95, expiresAt: new Date("2027-06-01T00:00:00.000Z"), createdAt: new Date("2026-05-01"),
        missing: [],
      },
      NOW,
    );
    expect(result.scores.overall).toBeGreaterThanOrEqual(80);
    expect(["Excellent", "Good"]).toContain(result.label);
    expect(result.scores.risk).toBeLessThan(30);
  });

  it("penalizes a rejected low-confidence document and marks it Poor/high-risk", () => {
    const result = scoreEvidenceDocument(
      { id: "d3", title: "Scan", type: "Unknown", status: "REJECTED", confidence: 20, missing: ["issuer", "date"] },
      NOW,
    );
    expect(result.label).toBe("Poor");
    expect(result.scores.risk).toBeGreaterThan(40);
    expect(result.findings.some((f) => f.severity === "critical")).toBe(true);
  });

  it("surfaces missing geolocation metadata for geo documents", () => {
    const result = scoreEvidenceDocument(
      { id: "d4", title: "Plot map", type: "Geolocation boundary", status: "UPLOADED", confidence: 40, missing: ["coordinates", "boundary", "area"] },
      NOW,
    );
    expect(result.findings.some((f) => /GPS metadata|coordinates/i.test(f.message))).toBe(true);
  });
});

describe("summarizeEvidenceIntelligence", () => {
  it("aggregates distribution, expired count, and top findings", () => {
    const { summary } = summarizeEvidenceIntelligence(
      [
        { id: "a", title: "Cert A", type: "Certification", status: "VALIDATED", confidence: 95, expiresAt: new Date("2027-06-01"), createdAt: new Date("2026-05-01"), missing: [] },
        { id: "b", title: "Cert B", type: "Certification", status: "VALIDATED", confidence: 90, expiresAt: new Date("2026-02-19"), createdAt: new Date("2025-02-19"), missing: [] },
        { id: "c", title: "Scan", type: "Unknown", status: "REJECTED", confidence: 15, missing: ["issuer"] },
      ],
      NOW,
    );
    expect(summary.documentCount).toBe(3);
    expect(summary.expiredCount).toBe(1);
    expect(summary.topFindings.length).toBeGreaterThan(0);
    expect(summary.averageOverall).toBeGreaterThan(0);
  });

  it("returns zeroed summary for no documents", () => {
    const { summary } = summarizeEvidenceIntelligence([], NOW);
    expect(summary.documentCount).toBe(0);
    expect(summary.averageOverall).toBe(0);
  });
});
