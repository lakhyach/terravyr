import { describe, expect, it } from "vitest";
import { assertRestoreTargetIsIsolated, backupObjectKey, backupRetentionDays } from "../../lib/backup-policy";

describe("backupObjectKey", () => {
  it("creates stable date-partitioned postgres backup keys", () => {
    expect(backupObjectKey("backups/postgres", new Date("2026-06-11T10:20:30.000Z"))).toBe(
      "backups/postgres/2026/06/11/terravyr-postgres-20260611T102030000Z.dump",
    );
  });
});

describe("backupRetentionDays", () => {
  it("uses a 30 day default and rejects invalid values", () => {
    expect(backupRetentionDays(undefined)).toBe(30);
    expect(() => backupRetentionDays("0")).toThrow(/at least 1/);
  });
});

describe("assertRestoreTargetIsIsolated", () => {
  it("rejects restore drills pointed at the production database", () => {
    expect(() =>
      assertRestoreTargetIsIsolated(
        "postgresql://user:pass@db.example.com:5432/terravyr",
        "postgresql://user:pass@db.example.com:5432/terravyr",
      ),
    ).toThrow(/must not match/);
  });
});
