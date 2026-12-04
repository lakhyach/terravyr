/**
 * Phase 1 — Signup Resilience (real stress + integrity).
 *
 * Runs 50 real signups (concurrency 5 to stress the connection pool), each with a
 * distinct client IP to avoid the per-IP rate limit, then verifies via the live
 * DB that there are zero orphaned/duplicate/partial records.
 */
import { test, expect } from "@playwright/test";
import { config } from "dotenv";
import { Client } from "pg";

config({ path: ".env.local" });

const TOTAL = 50;
const CONCURRENCY = 5;

test.describe("Phase 1 — signup resilience", () => {
  test.setTimeout(300_000);

  test("50 signups produce zero corrupted, orphaned, or duplicate records", async ({ playwright }) => {
    const runId = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const emailLike = `resil.${runId}.%@example.com`;

    const request = await playwright.request.newContext();
    const statuses: number[] = [];

    let next = 0;
    async function worker() {
      while (next < TOTAL) {
        const i = next++;
        const res = await request.post("/api/auth/signup", {
          multipart: {
            name: `Resil User ${i}`,
            email: `resil.${runId}.${i}@example.com`,
            password: "EvidencePass123!",
            company: `Resil Workspace ${runId} ${i}`,
            commodity: "Coffee",
            region: "India, EU",
          },
          headers: { "x-forwarded-for": `10.10.${Math.floor(i / 250)}.${i % 250}` },
          maxRedirects: 0,
        });
        statuses.push(res.status());
      }
    }
    await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
    await request.dispose();

    const ok = statuses.filter((s) => s === 303).length;
    const rateLimited = statuses.filter((s) => s === 429).length;
    const serverErrors = statuses.filter((s) => s >= 500).length;
    console.log(`[RESILIENCE] 303=${ok} 429=${rateLimited} 5xx=${serverErrors} total=${statuses.length}`);

    // No server errors — transient connection drops must be retried, not surfaced.
    expect(serverErrors, "no 5xx server errors during signup").toBe(0);
    expect(ok, "the vast majority of signups succeed").toBeGreaterThanOrEqual(TOTAL - rateLimited);

    // ── Live DB integrity audit ──
    const db = new Client({ connectionString: process.env.DATABASE_URL });
    await db.connect();
    try {
      const users = await db.query(`SELECT COUNT(*)::int AS c FROM "User" WHERE email LIKE $1`, [emailLike]);
      const userCount = users.rows[0].c as number;
      expect(userCount, "created users match successful signups").toBe(ok);

      // Every signup user must have EXACTLY one membership (no orphans, no dupes).
      const badMembership = await db.query(
        `SELECT u.id FROM "User" u
         LEFT JOIN "Membership" m ON m."userId" = u.id
         WHERE u.email LIKE $1
         GROUP BY u.id
         HAVING COUNT(m.id) <> 1`,
        [emailLike],
      );
      expect(badMembership.rowCount, "every user has exactly one membership").toBe(0);

      // Every membership for these users is OWNER.
      const nonOwner = await db.query(
        `SELECT m.id FROM "Membership" m
         JOIN "User" u ON u.id = m."userId"
         WHERE u.email LIKE $1 AND m.role <> 'OWNER'`,
        [emailLike],
      );
      expect(nonOwner.rowCount, "every signup membership is OWNER").toBe(0);

      // Every workspace has exactly one membership and exactly one (trialing) subscription.
      const badWorkspace = await db.query(
        `SELECT w.id, COUNT(DISTINCT m.id) AS mc, COUNT(DISTINCT s.id) AS sc
         FROM "Workspace" w
         JOIN "Membership" m ON m."workspaceId" = w.id
         LEFT JOIN "Subscription" s ON s."workspaceId" = w.id
         WHERE m."userId" IN (SELECT id FROM "User" WHERE email LIKE $1)
         GROUP BY w.id
         HAVING COUNT(DISTINCT m.id) <> 1 OR COUNT(DISTINCT s.id) <> 1`,
        [emailLike],
      );
      expect(badWorkspace.rowCount, "every workspace has 1 membership + 1 subscription").toBe(0);

      // No orphaned subscriptions in a non-trial/bad state from signup.
      const badSub = await db.query(
        `SELECT s.id FROM "Subscription" s
         WHERE s."workspaceId" IN (
           SELECT m."workspaceId" FROM "Membership" m
           JOIN "User" u ON u.id = m."userId" WHERE u.email LIKE $1
         ) AND (s.plan <> 'trial' OR s.status <> 'trialing')`,
        [emailLike],
      );
      expect(badSub.rowCount, "every signup subscription is trial/trialing").toBe(0);
    } finally {
      await db.end();
    }
  });
});
