import { describe, expect, it } from "vitest";
import { pricingPlans } from "../../lib/brand";
import { getPlanUsageLimits, planFromId, planRank, isPlanUpgrade, isPlanDowngrade } from "../../lib/billing-plans";
import { planEntitlements } from "../../lib/entitlements";

/**
 * Terravyr previously carried two disagreeing plan catalogs: lib/brand.ts
 * (published on the pricing page and enforced by entitlements) and a hardcoded
 * table in lib/billing-plans.ts. Starter allowed 50 suppliers in one and 10 in
 * the other. These tests pin the catalogs together so a future edit to pricing
 * cannot silently create a quota that contradicts what the customer paid for.
 */
describe("plan catalog single source of truth", () => {
  const paidPlans = ["starter", "growth", "scale"] as const;

  it.each(paidPlans)("usage limits for %s match the published pricing catalog", (planId) => {
    const published = pricingPlans.find((plan) => plan.id === planId);
    expect(published, `pricing catalog is missing ${planId}`).toBeDefined();

    const limits = getPlanUsageLimits(planId);
    expect(limits.suppliers).toBe(published!.usage.suppliers);
    expect(limits.plots).toBe(published!.usage.plots);
    expect(limits.documents).toBe(published!.usage.documents);
    expect(limits.members).toBe(published!.usage.seats);
    expect(limits.aiCredits).toBe(published!.usage.aiCredits);
  });

  it.each(paidPlans)("entitlements for %s match the published pricing catalog", (planId) => {
    const published = pricingPlans.find((plan) => plan.id === planId)!;
    const limits = planEntitlements[planId];

    expect(limits.suppliers).toBe(published.usage.suppliers);
    expect(limits.seats).toBe(published.usage.seats);
    expect(limits.plots).toBe(published.usage.plots);
    expect(limits.aiCreditsMonthly).toBe(published.usage.aiCredits);
  });

  it("gives the starter plan the advertised supplier quota, not the stale one", () => {
    // Regression guard for the exact conflict that existed.
    expect(getPlanUsageLimits("starter").suppliers).toBe(50);
    expect(getPlanUsageLimits("starter").suppliers).not.toBe(10);
  });

  it("treats enterprise as unlimited rather than throwing", () => {
    const limits = getPlanUsageLimits("enterprise");
    expect(limits.suppliers).toBeNull();
    expect(limits.aiCredits).toBeNull();
  });

  it("falls back to a known plan for unrecognised ids", () => {
    expect(() => getPlanUsageLimits("not-a-real-plan")).not.toThrow();
    expect(planFromId("not-a-real-plan")).toBeTruthy();
  });

  it("orders plans so upgrade and downgrade detection is consistent", () => {
    expect(planRank("starter")).toBeLessThan(planRank("growth"));
    expect(planRank("growth")).toBeLessThan(planRank("scale"));

    expect(isPlanUpgrade("starter", "scale")).toBe(true);
    expect(isPlanDowngrade("scale", "starter")).toBe(true);
    expect(isPlanUpgrade("growth", "growth")).toBe(false);
    expect(isPlanDowngrade("growth", "growth")).toBe(false);
  });

  it("keeps every published plan priced and non-zero", () => {
    for (const plan of pricingPlans) {
      expect(plan.price, `${plan.id} must have a price`).toBeGreaterThan(0);
      expect(plan.annualPrice, `${plan.id} must have an annual price`).toBeGreaterThan(0);
      // Annual must be cheaper than 12x monthly or the annual toggle misleads customers.
      expect(plan.annualPrice).toBeLessThan(plan.price * 12);
    }
  });
});
