import { describe, expect, it } from "vitest";
import { formatAssistantText } from "../../lib/format-assistant";

describe("formatAssistantText (response presentation layer)", () => {
  it("strips bold/italic/code markers but keeps the words", () => {
    const out = formatAssistantText("Your **readiness** is _low_ at `48%`.");
    expect(out).toBe("Your readiness is low at 48%.");
  });

  it("converts inline citation links to plain entity names", () => {
    const out = formatAssistantText("Focus on [Riverbend](supplier:s1) first.");
    expect(out).toBe("Focus on Riverbend first.");
    expect(out).not.toMatch(/supplier:/);
  });

  it("removes horizontal-rule separators", () => {
    const out = formatAssistantText("Summary\n\n---\n\nDetails");
    expect(out).not.toContain("---");
    expect(out).toContain("Summary");
    expect(out).toContain("Details");
  });

  it("normalizes markdown tables into readable lines", () => {
    const out = formatAssistantText("| Factor | State |\n|--------|-------|\n| Evidence | 48% |");
    expect(out).not.toContain("|---");
    expect(out).toMatch(/Evidence · 48%|Factor · State/);
  });

  it("normalizes bullets and collapses excess whitespace", () => {
    const out = formatAssistantText("- one\n*  two\n\n\n\n• three");
    expect(out).toContain("• one");
    expect(out).toContain("• two");
    expect(out).not.toMatch(/\n{3,}/);
  });

  it("strips the deterministic fallback underscore note markers", () => {
    const out = formatAssistantText("Answer here.\n\n_(Generated from your live workspace data.)_");
    expect(out).toContain("(Generated from your live workspace data.)");
    expect(out).not.toMatch(/_\(/);
  });

  it("strips internal/report-style header labels but keeps the content", () => {
    const out = formatAssistantText("Current limitation: no plot risk data is available yet.");
    expect(out).toBe("no plot risk data is available yet.");
    expect(out).not.toMatch(/current limitation/i);
  });

  it("removes 'What you can do next' / 'Why it helps' scaffolding labels", () => {
    expect(formatAssistantText("What you can do next: upload evidence.")).toBe("upload evidence.");
    expect(formatAssistantText("Why it helps — it raises readiness.")).toBe("it raises readiness.");
  });

  it("is idempotent and safe on empty/partial input", () => {
    expect(formatAssistantText("")).toBe("");
    const once = formatAssistantText("**bold");
    expect(formatAssistantText(once)).toBe(once);
  });
});
