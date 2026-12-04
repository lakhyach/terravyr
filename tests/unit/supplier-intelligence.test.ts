import { describe, expect, it } from "vitest";
import { buildSupplierIntelligence } from "../../lib/supplier-intelligence";

const NOW = new Date("2026-06-23T00:00:00.000Z");

describe("buildSupplierIntelligence", () => {
  it("recommends mapping plots when none exist and collecting baseline evidence", () => {
    const intel = buildSupplierIntelligence({
      supplier: { id: "s1", name: "Riverbend", country: "Brazil", commodity: "Coffee", evidence: 10, plots: 0, risk: "High", status: "INVITED" },
      documents: [],
      now: NOW,
    });
    expect(intel.recommendations.some((r) => /Map production plots/i.test(r.title))).toBe(true);
    expect(intel.recommendations.some((r) => /baseline evidence/i.test(r.title))).toBe(true);
    expect(intel.scores.readiness).toBe(10);
    expect(["D", "F"]).toContain(intel.healthGrade);
  });

  it("produces a healthy profile for a well-covered low-risk supplier", () => {
    const intel = buildSupplierIntelligence({
      supplier: { id: "s2", name: "Highland", country: "Colombia", commodity: "Coffee", evidence: 92, plots: 4, risk: "Low", status: "EVIDENCE_READY" },
      documents: [
        { id: "d1", title: "FSC", type: "Certification", status: "VALIDATED", confidence: 95, expiresAt: new Date("2027-06-01"), createdAt: new Date("2026-05-01"), missing: [] },
        { id: "d2", title: "Land title", type: "Land title", status: "VALIDATED", confidence: 90, createdAt: new Date("2026-04-01"), missing: [] },
      ],
      activity: [{ action: "evidence.validated", target: "FSC", time: "2026-06-20T00:00:00.000Z" }],
      now: NOW,
    });
    expect(intel.scores.health).toBeGreaterThanOrEqual(70);
    expect(intel.scores.risk).toBeLessThan(50);
    expect(intel.evidence.summary.documentCount).toBe(2);
    expect(intel.timeline.length).toBeGreaterThan(0);
  });

  it("composes risk factors and an evidence summary from real inputs", () => {
    const intel = buildSupplierIntelligence({
      supplier: { id: "s3", name: "Delta", country: "Indonesia", commodity: "Palm oil", evidence: 40, plots: 2, risk: "Medium", status: "REVIEW_NEEDED" },
      documents: [
        { id: "d1", title: "Cert", type: "Certification", status: "EXTRACTED", confidence: 60, expiresAt: new Date("2026-07-10"), createdAt: new Date("2025-07-10"), missing: ["issuer"] },
      ],
      now: NOW,
    });
    expect(intel.riskFactors.length).toBeGreaterThan(0);
    expect(intel.scores.compliance).toBeGreaterThan(0);
    expect(intel.recommendations.length).toBeGreaterThan(0);
  });
});
