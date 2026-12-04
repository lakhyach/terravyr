import { describe, expect, it } from "vitest";
import { alertRecipientsFromEnv, evaluateHealthPayload } from "../../lib/operations-monitor";

describe("evaluateHealthPayload", () => {
  it("marks healthy payloads as non-alerting", () => {
    const result = evaluateHealthPayload({
      ok: true,
      checks: {
        app: { ok: true },
        database: { ok: true },
      },
      checkedAt: "2026-06-11T00:00:00.000Z",
    });

    expect(result.ok).toBe(true);
    expect(result.failingChecks).toEqual([]);
  });

  it("summarizes failing checks for operator alerts", () => {
    const result = evaluateHealthPayload({
      ok: false,
      checks: {
        app: { ok: true },
        database: { ok: false, detail: "Database health check failed." },
        redis: { ok: false },
      },
    });

    expect(result.ok).toBe(false);
    expect(result.failingChecks).toEqual([
      "database: Database health check failed.",
      "redis: failed",
    ]);
  });
});

describe("alertRecipientsFromEnv", () => {
  it("splits and trims comma separated alert emails", () => {
    expect(alertRecipientsFromEnv("ops@terravyr.com, founder@terravyr.com ")).toEqual([
      "ops@terravyr.com",
      "founder@terravyr.com",
    ]);
  });
});
