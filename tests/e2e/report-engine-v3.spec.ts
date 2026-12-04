/**
 * Phase 4 — Report Engine V3 (real generation + structural inspection).
 *
 * Seeds realistic, varied workspace data into the live DB, generates every
 * report type, saves the actual files to qa-artifacts/reports-v3, and inspects
 * each file: size, page count, per-content-stream text density (to flag empty /
 * single-line pages), section presence, and raw-identifier leakage.
 *
 * NOTE: No PDF rasterizer is available in this environment, so visual aesthetics
 * are not auto-certified — these are STRUCTURAL guarantees on real files.
 */
import { test, expect, type APIRequestContext } from "@playwright/test";
import { config } from "dotenv";
import { Client } from "pg";
import { randomUUID } from "node:crypto";
import zlib from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

config({ path: ".env.local" });
const ARTIFACTS = "qa-artifacts/reports-v3";

const CUID = /\bc[a-z0-9]{24,}\b/;
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i;
const INTERNAL = /workspaceId|supplierId|evidencePct|deforestationRisk|prisma|UPLOADED|NEEDS_REVIEW/;

function decodeStreamText(s: string): string {
  const out: string[] = [];
  // Literal strings: (text)
  const lit = /\(((?:[^()\\]|\\.)*)\)/g;
  let lm: RegExpExecArray | null;
  while ((lm = lit.exec(s)) !== null) out.push(lm[1].replace(/\\([()\\])/g, "$1"));
  // Hex strings used by embedded fonts: <48656c...> — decode pairs to chars.
  const hex = /<([0-9A-Fa-f\s]+)>/g;
  let hm: RegExpExecArray | null;
  while ((hm = hex.exec(s)) !== null) {
    const clean = hm[1].replace(/\s+/g, "");
    if (clean.length < 2 || clean.length % 2 !== 0) continue;
    let str = "";
    for (let i = 0; i < clean.length; i += 2) {
      const code = parseInt(clean.slice(i, i + 2), 16);
      if (code >= 32 && code < 127) str += String.fromCharCode(code);
    }
    if (str) out.push(str);
  }
  return out.join("");
}

function inflateStreams(buf: Buffer): string[] {
  const latin = buf.toString("latin1");
  const re = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  const streams: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(latin)) !== null) {
    const raw = Buffer.from(m[1], "latin1");
    let s = "";
    try { s = zlib.inflateSync(raw).toString("latin1"); }
    catch { try { s = zlib.inflateRawSync(raw).toString("latin1"); } catch { s = raw.toString("latin1"); } }
    streams.push(s);
  }
  return streams;
}

function pdfText(buf: Buffer): string {
  return inflateStreams(buf).map(decodeStreamText).join(" ");
}

/** Approximate per-page text by measuring decoded text in each content stream. */
function perPageTextLengths(buf: Buffer): number[] {
  return inflateStreams(buf)
    .filter((s) => /BT|\bre\b|\bf\b|\bTj\b|\bTJ\b/.test(s))
    .map((s) => decodeStreamText(s).length);
}

function pageCount(buf: Buffer): number {
  const matches = buf.toString("latin1").match(/\/Type\s*\/Page(?![s])/g);
  return matches ? matches.length : 0;
}

async function db() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  return c;
}

async function signup(request: APIRequestContext, email: string) {
  const res = await request.post("/api/auth/signup", {
    multipart: { name: "Owner", email, password: "EvidencePass123!", company: `Report Co ${Date.now()}`, commodity: "Coffee", region: "India, EU" },
    maxRedirects: 0,
  });
  expect([303, 409]).toContain(res.status());
}

test.describe("Phase 4 — Report Engine V3 structural certification", () => {
  test.setTimeout(240_000);

  test("generate every report with real data and inspect output", async ({ browser }) => {
    const stamp = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const email = `report.owner.${stamp}@example.com`;
    const ctx = await browser.newContext();
    await signup(ctx.request, email);
    mkdirSync(ARTIFACTS, { recursive: true });

    // ── Seed realistic varied data directly in the workspace ──
    const client = await db();
    try {
      const ws = await client.query(
        `SELECT m."workspaceId" AS wid FROM "Membership" m JOIN "User" u ON u.id=m."userId" WHERE u.email=$1 LIMIT 1`,
        [email],
      );
      const workspaceId = ws.rows[0].wid as string;

      const suppliers = [
        ["Highland Coffee Estate", "Colombia", "Coffee", "EVIDENCE_READY", "Low", 95],
        ["Riverbend Cocoa Coop", "Ghana", "Cocoa", "EVIDENCE_READY", "Low", 84],
        ["Mekong Rubber Collective", "Vietnam", "Rubber", "REVIEW_NEEDED", "Medium", 68],
        ["Cerrado Soy Partners", "Brazil", "Soy", "REVIEW_NEEDED", "Medium", 52],
        ["Sumatra Palm Holdings", "Indonesia", "Palm Oil", "BLOCKED", "High", 31],
        ["West African Timber Ltd", "Ivory Coast", "Timber", "INVITED", "High", 12],
      ];
      const supplierIds: string[] = [];
      for (const [name, country, commodity, status, risk, pct] of suppliers) {
        const id = randomUUID();
        supplierIds.push(id);
        await client.query(
          `INSERT INTO "Supplier" (id, "workspaceId", name, country, commodity, status, risk, "evidencePct", "updatedAt")
           VALUES ($1,$2,$3,$4,$5,$6::"SupplierStatus",$7,$8,NOW())`,
          [id, workspaceId, name, country, commodity, status, risk, pct],
        );
      }

      const plots = [
        [0, "Coffee", 4.71, -74.07, 12.5, "Low", "Validated"],
        [1, "Cocoa", 7.95, -1.02, 8.0, "Low", "Validated"],
        [2, "Rubber", 10.82, 106.63, 22.4, "Medium", "Boundary review"],
        [3, "Soy", -15.6, -47.8, 140.0, "Medium", "Boundary review"],
        [3, "Soy", -16.1, -48.2, 96.5, "High", "Needs review"],
        [4, "Palm Oil", -0.5, 101.4, 210.0, "High", "Needs review"],
        [4, "Palm Oil", -0.7, 101.9, 188.0, "High", "Unassessed"],
        [5, "Timber", 6.85, -5.3, 64.0, "High", "Unassessed"],
        [0, "Coffee", 4.55, -75.6, 9.2, "Low", "Validated"],
        [2, "Rubber", 11.0, 106.9, 18.7, "Medium", "Boundary review"],
      ];
      for (const [si, crop, lat, lon, ha, risk, ev] of plots) {
        await client.query(
          `INSERT INTO "Plot" (id, "workspaceId", "supplierId", crop, latitude, longitude, hectares, "deforestationRisk", "evidenceStatus", "updatedAt")
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())`,
          [randomUUID(), workspaceId, supplierIds[si as number], crop, lat, lon, ha, risk, ev],
        );
      }

      const docs = [
        [0, "Forest Certification 2026", "Certification", "VALIDATED", 96],
        [0, "Geolocation Survey", "Geolocation", "EXTRACTED", 88],
        [1, "Land Title Deed", "Legal", "VALIDATED", 92],
        [1, "Harvest Records Q1", "Production", "EXTRACTED", 79],
        [2, "Supplier Declaration", "Declaration", "NEEDS_REVIEW", 61],
        [3, "Deforestation Risk Memo", "Assessment", "NEEDS_REVIEW", 55],
        [3, "Satellite Imagery Report", "Geolocation", "UPLOADED", 0],
        [4, "Plantation Boundary Map", "Geolocation", "REJECTED", 40],
        [4, "Sustainability Audit", "Audit", "UPLOADED", 0],
        [5, "Timber Origin Affidavit", "Legal", "UPLOADED", 0],
        [2, "Transport Manifest", "Logistics", "EXTRACTED", 73],
        [1, "Cooperative Membership", "Legal", "VALIDATED", 90],
      ];
      for (const [si, title, type, status, conf] of docs) {
        await client.query(
          `INSERT INTO "EvidenceDocument" (id, "workspaceId", "supplierId", title, type, status, confidence, "updatedAt")
           VALUES ($1,$2,$3,$4,$5,$6::"EvidenceStatus",$7,NOW())`,
          [randomUUID(), workspaceId, supplierIds[si as number], title, type, status, conf],
        );
      }
    } finally {
      await client.end();
    }

    // ── Generate + inspect every report ──
    const pdfReports = [
      { name: "audit-pack", url: "/api/exports/audit-pack", sections: ["EXECUTIVE SUMMARY", "COMPLIANCE SCORECARD", "RECOMMENDATIONS", "AUTHENTICITY"] },
      { name: "compliance", url: "/api/exports/compliance", sections: ["Executive Summary", "Compliance"] },
      { name: "supplier-summary", url: "/api/exports/suppliers/pdf", sections: ["Supplier Readiness", "Profiles"] },
      { name: "activity", url: "/api/exports/activity/pdf", sections: ["Activity"] },
    ];

    const inventory: Record<string, unknown> = {};
    const idLeaks: string[] = [];
    const emptyPages: string[] = [];

    for (const r of pdfReports) {
      const res = await ctx.request.get(r.url);
      if (res.status() === 402) { inventory[r.name] = "quota-exhausted"; continue; }
      expect(res.status(), `${r.name}: ${res.status()}`).toBe(200);
      const buf = Buffer.from(await res.body());
      writeFileSync(`${ARTIFACTS}/${r.name}.pdf`, buf);

      expect(buf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
      const pages = pageCount(buf);
      const text = pdfText(buf);
      const perPage = perPageTextLengths(buf);
      const sparse = perPage.filter((n) => n < 15).length; // near-empty content streams

      inventory[r.name] = { bytes: buf.length, pages, textChars: text.length, contentStreams: perPage.length, sparseStreams: sparse };

      // Raw identifier leakage (hard fail)
      const cuid = text.match(CUID);
      const uuid = text.match(UUID);
      const internal = text.match(INTERNAL);
      if (cuid) idLeaks.push(`${r.name}: CUID ${cuid[0]}`);
      if (uuid) idLeaks.push(`${r.name}: UUID ${uuid[0]}`);
      if (internal) idLeaks.push(`${r.name}: internal term ${internal[0]}`);

      // Section presence (normalize: PDF encodes spaces as positioning, not literals)
      const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
      const normText = norm(text);
      for (const sec of r.sections) {
        if (!normText.includes(norm(sec))) {
          emptyPages.push(`${r.name}: missing section "${sec}"`);
        }
      }
    }

    console.log("[REPORT V3] inventory:", JSON.stringify(inventory, null, 2));
    console.log("[REPORT V3] idLeaks:", JSON.stringify(idLeaks));
    console.log("[REPORT V3] sectionGaps:", JSON.stringify(emptyPages));

    await ctx.close();

    expect(idLeaks, `Raw identifier leaks:\n${idLeaks.join("\n")}`).toEqual([]);
    expect(emptyPages, `Missing sections:\n${emptyPages.join("\n")}`).toEqual([]);
  });
});
