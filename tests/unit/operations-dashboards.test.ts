import { describe, expect, it } from "vitest";
import { isPlanUpgrade, isPlanDowngrade, planRank } from "../../lib/billing-plans";
import { buildUsageWarnings, projectedOveragePct } from "../../lib/usage-warnings";

describe("billing plans", () => {
  it("detects plan upgrades and downgrades", () => {
    expect(isPlanUpgrade("starter", "scale")).toBe(true);
    expect(isPlanDowngrade("scale", "starter")).toBe(true);
    expect(isPlanUpgrade("scale", "growth")).toBe(false);
    expect(planRank("growth")).toBe(1);
  });
});

describe("usage warnings", () => {
  it("flags approaching-limit usage with the correct severity", () => {
    const warnings = buildUsageWarnings(
      {
        usage: { suppliers: 80, plots: 40 },
        limits: { suppliers: 100, plots: 100 },
      },
      "growth",
    );
    expect(warnings.length).toBe(1);
    expect(warnings[0]?.severity).toBe("warning");
    expect(projectedOveragePct({ usage: { suppliers: 80 }, limits: { suppliers: 100 } })).toBe(80);
  });
});