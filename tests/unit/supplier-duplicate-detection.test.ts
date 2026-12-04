import { describe, expect, it } from "vitest";
import { scoreSupplierDuplicateCandidate } from "../../lib/evidence-lifecycle";

describe("scoreSupplierDuplicateCandidate", () => {
  it("does not flag distinct numbered suppliers in the same corridor as duplicates", () => {
    const score = scoreSupplierDuplicateCandidate(
      { name: "Quota Supplier 1 1783542677984-6703", country: "India", commodity: "Coffee" },
      { name: "Quota Supplier 0 1783542677984-6703", country: "India", commodity: "Coffee" },
    );

    expect(score).toBeLessThan(0.6);
  });

  it("flags near-identical supplier names in the same corridor", () => {
    const score = scoreSupplierDuplicateCandidate(
      { name: "Acme Coffee Estate Pvt Ltd", country: "India", commodity: "Coffee" },
      { name: "Acme Coffee Estate Private Limited", country: "India", commodity: "Coffee" },
    );

    expect(score).toBeGreaterThanOrEqual(0.6);
  });
});
