/**
 * Phase 1 — RBAC Certification (real users, live DB, real sessions).
 *
 * Provisions four real users in ONE workspace (Owner via signup; Admin/Analyst/
 * Viewer seeded directly into the live database with real bcrypt passwords),
 * signs in as each, and executes role-gated actions, asserting the permission
 * matrix. Entitlement limits (402) are treated as "permitted" — only 403 means
 * the role was denied.
 */
import { test, expect, type APIRequestContext } from "@playwright/test";
import { config } from "dotenv";
import { Client } from "pg";
import { hash } from "bcryptjs";
import { randomUUID } from "node:crypto";

config({ path: ".env.local" });

const PASSWORD = "EvidencePass123!";
type Role = "OWNER" | "ADMIN" | "ANALYST" | "VIEWER";

async function db() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  return client;
}

async function signup(request: APIRequestContext, email: string, company: string) {
  const res = await request.post("/api/auth/signup", {
    multipart: {
      name: "Owner User",
      email,
      password: PASSWORD,
      company,
      commodity: "Coffee",
      region: "India, EU",
    },
    maxRedirects: 0,
  });
  expect([303, 409], await res.text()).toContain(res.status());
}

async function signin(request: APIRequestContext, email: string) {
  const res = await request.post("/api/auth/signin", {
    form: { email, password: PASSWORD },
    maxRedirects: 0,
  });
  // 303 → redirect to /dashboard with session cookie set on the context.
  expect(res.status(), `signin ${email}`).toBe(303);
}

/** Seed a user + membership directly in the workspace with a given role. */
async function seedMember(client: Client, workspaceId: string, email: string, role: Role) {
  const passwordHash = await hash(PASSWORD, 12);
  const userId = randomUUID();
  await client.query(
    `INSERT INTO "User" (id, email, name, "passwordHash", "emailVerified", "updatedAt")
     VALUES ($1, $2, $3, $4, NOW(), NOW())
     ON CONFLICT (email) DO UPDATE SET "passwordHash" = EXCLUDED."passwordHash"`,
    [userId, email, `${role} User`, passwordHash],
  );
  const resolved = await client.query(`SELECT id FROM "User" WHERE email = $1`, [email]);
  const realUserId = resolved.rows[0].id as string;
  await client.query(
    `INSERT INTO "Membership" (id, "userId", "workspaceId", role)
     VALUES ($1, $2, $3, $4::"Role")
     ON CONFLICT ("userId", "workspaceId") DO UPDATE SET role = EXCLUDED.role`,
    [randomUUID(), realUserId, workspaceId, role],
  );
}

test.describe("Phase 1 — RBAC certification", () => {
  test.setTimeout(180_000);

  test("permission matrix is enforced across Owner/Admin/Analyst/Viewer", async ({ browser }) => {
    const stamp = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const ownerEmail = `rbac.owner.${stamp}@example.com`;
    const adminEmail = `rbac.admin.${stamp}@example.com`;
    const analystEmail = `rbac.analyst.${stamp}@example.com`;
    const viewerEmail = `rbac.viewer.${stamp}@example.com`;

    // Owner via real signup.
    const ownerCtx = await browser.newContext();
    await signup(ownerCtx.request, ownerEmail, `RBAC Corp ${stamp}`);

    // Resolve the workspace id, then seed the other three roles into it.
    const client = await db();
    let workspaceId = "";
    try {
      const ws = await client.query(
        `SELECT m."workspaceId" AS wid FROM "Membership" m
         JOIN "User" u ON u.id = m."userId" WHERE u.email = $1 LIMIT 1`,
        [ownerEmail],
      );
      workspaceId = ws.rows[0].wid as string;
      expect(workspaceId, "workspace id resolved").toBeTruthy();

      await seedMember(client, workspaceId, adminEmail, "ADMIN");
      await seedMember(client, workspaceId, analystEmail, "ANALYST");
      await seedMember(client, workspaceId, viewerEmail, "VIEWER");
    } finally {
      await client.end();
    }

    // Authenticated contexts for each role.
    const adminCtx = await browser.newContext();
    const analystCtx = await browser.newContext();
    const viewerCtx = await browser.newContext();
    await signin(adminCtx.request, adminEmail);
    await signin(analystCtx.request, analystEmail);
    await signin(viewerCtx.request, viewerEmail);

    const roles: Record<Role, APIRequestContext> = {
      OWNER: ownerCtx.request,
      ADMIN: adminCtx.request,
      ANALYST: analystCtx.request,
      VIEWER: viewerCtx.request,
    };

    // Actions return a status; we classify allowed (not 403) vs denied (403).
    const actions = {
      createSupplier: (r: APIRequestContext) =>
        r.post("/api/suppliers", { data: { name: `S ${stamp} ${Math.random()}`, country: "India", commodity: "Coffee" } }),
      createToken: (r: APIRequestContext) => r.post("/api/developers/tokens", { data: { name: "tok" } }),
      listTokens: (r: APIRequestContext) => r.get("/api/developers/tokens"),
      createWebhook: (r: APIRequestContext) =>
        r.post("/api/developers/webhooks", { data: { url: `https://example.com/${stamp}/${Math.random()}`, events: ["report.exported"] } }),
      invite: (r: APIRequestContext) =>
        r.post("/api/invites", { data: { email: `invitee.${Math.random()}@example.com`, role: "VIEWER" } }),
    } as const;

    type ActionName = keyof typeof actions;
    const status: Record<string, number> = {};
    for (const role of Object.keys(roles) as Role[]) {
      for (const action of Object.keys(actions) as ActionName[]) {
        const res = await actions[action](roles[role]);
        status[`${role}.${action}`] = res.status();
      }
    }
    console.log("[RBAC] status matrix:", JSON.stringify(status, null, 2));

    const denied = (s: number) => s === 403;
    const permitted = (s: number) => s !== 403; // 200/201/202/402/409 all mean role allowed

    const failures: string[] = [];
    const check = (key: string, want: "denied" | "permitted") => {
      const s = status[key];
      const ok = want === "denied" ? denied(s) : permitted(s);
      if (!ok) failures.push(`${key} expected ${want}, got ${s}`);
    };

    // Admin-gated actions: Owner+Admin permitted; Analyst+Viewer denied.
    for (const action of ["createToken", "listTokens", "createWebhook", "invite"]) {
      check(`OWNER.${action}`, "permitted");
      check(`ADMIN.${action}`, "permitted");
      check(`ANALYST.${action}`, "denied");
      check(`VIEWER.${action}`, "denied");
    }

    // Core write (supplier create): Owner+Admin+Analyst permitted; Viewer denied (read-only).
    check("OWNER.createSupplier", "permitted");
    check("ADMIN.createSupplier", "permitted");
    check("ANALYST.createSupplier", "permitted");
    check("VIEWER.createSupplier", "denied");

    await ownerCtx.close();
    await adminCtx.close();
    await analystCtx.close();
    await viewerCtx.close();

    expect(failures, `RBAC violations:\n${failures.join("\n")}`).toEqual([]);
  });
});
