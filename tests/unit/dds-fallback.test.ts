import { describe, expect, it } from "vitest";
import { buildDeterministicDdsDraft } from "../../lib/ai-copilot";

describe("buildDeterministicDdsDraft (LLM-free DDS fallback)", () => {
  it("produces a structured Article 4 draft grounded in supplier facts", () => {
    const draft = buildDeterministicDdsDraft(
      { name: "Highland", country: "Colombia", commodity: "Coffee", evidence: 88, plots: 3 },
      "- Certification: FSC (Validated, 95%)",
      "negligible",
    );
    expect(draft).toMatch(/DUE DILIGENCE STATEMENT/);
    expect(draft).toContain("Highland");
    expect(draft).toContain("Colombia");
    expect(draft).toContain("88%");
    expect(draft).toMatch(/NEGLIGIBLE risk/);
    // geolocation present → not flagged missing
    expect(draft).toMatch(/3 production plot/);
  });

  it("flags missing geolocation when no plots are mapped", () => {
    const draft = buildDeterministicDdsDraft(
      { name: "Riverbend", country: "Brazil", commodity: "Coffee", evidence: 12, plots: 0 },
      "No evidence documents uploaded.",
      "high",
    );
    expect(draft).toMatch(/\[MISSING: production plot geolocation/);
    expect(draft).toMatch(/HIGH risk/);
    expect(draft).toMatch(/enhanced due diligence/i);
  });

  it("never returns the old static error string", () => {
    const draft = buildDeterministicDdsDraft(
      { name: "X", country: "Y", commodity: "Z", evidence: 50, plots: 1 },
      "- summary",
      "standard",
    );
    expect(draft).not.toContain("Draft generation failed.");
    expect(draft.length).toBeGreaterThan(100);
  });
});
