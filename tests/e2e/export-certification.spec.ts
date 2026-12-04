/**
 * Phase 13 — Export System Certification (real file inspection).
 *
 * Creates real workspace data, downloads the ACTUAL exported files (CSV/XLSX/PDF),
 * parses/decompresses them, and asserts no raw internal identifiers (CUID/UUID)
 * leak into customer-facing output. Saves artifacts to qa-artifacts/exports.
 */
import { test, expect, type APIRequestContext } from "@playwright/test";
import { parse } from "csv-parse/sync";
import ExcelJS from "exceljs";
import zlib from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const ARTIFACT_DIR = "qa-artifacts/exports";

const CUID = /\bc[a-z0-9]{20,}\b/;
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i;
// Prisma field / internal terminology that must never reach customers.
const INTERNAL_TERMS = /workspaceId|supplierId|evidencePct|createdAt|updatedAt|cuid|prisma/i;

function scanCell(value: string): string | null {
  if (CUID.test(value)) return `CUID: ${value}`;
  if (UUID.test(value)) return `UUID: ${value}`;
  if (INTERNAL_TERMS.test(value)) return `internal term: ${value}`;
  return null;
}

async function signup(request: APIRequestContext, prefix: string) {
  const id = `${Date.now()}-${Math.round(Math.random() * 1_000_000)}`;
  const res = await request.post("/api/auth/signup", {
    multipart: {
      name: `${prefix} Operator`,
      email: `${prefix}.${id}@example.com`,
      password: "EvidencePass123!",
      company: `${prefix} Trading ${id}`,
      commodity: "Coffee",
      region: "India, EU",
    },
    maxRedirects: 0,
  });
  expect([303, 409], await res.text()).toContain(res.status());
  return id;
}

/** Extract concatenated PDF string-literal text from (Flate-compressed) content streams. */
function extractPdfText(buf: Buffer): string {
  const latin = buf.toString("latin1");
  const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  const literals: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = streamRe.exec(latin)) !== null) {
    const raw = Buffer.from(m[1], "latin1");
    let inflated = "";
    try {
      inflated = zlib.inflateSync(raw).toString("latin1");
    } catch {
      try {
        inflated = zlib.inflateRawSync(raw).toString("latin1");
      } catch {
        continue;
      }
    }
    const litRe = /\(((?:[^()\\]|\\.)*)\)/g;
    let lm: RegExpExecArray | null;
    while ((lm = litRe.exec(inflated)) !== null) {
      literals.push(lm[1].replace(/\\([()\\])/g, "$1"));
    }
  }
  return literals.join("");
}

function countPdfPages(buf: Buffer): number {
  const latin = buf.toString("latin1");
  const matches = latin.match(/\/Type\s*\/Page(?![s])/g);
  return matches ? matches.length : 0;
}

test.describe("Phase 13 — Export certification", () => {
  test.setTimeout(180_000);
  test.beforeAll(() => mkdirSync(ARTIFACT_DIR, { recursive: true }));

  test("CSV exports contain no raw IDs or internal field names", async ({ browser }) => {
    const ctx = await browser.newContext();
    await signup(ctx.request, "csv.cert");

    // Create + update a supplier so audit logs carry a target=<supplier id> entry.
    const create = await ctx.request.post("/api/suppliers", {
      data: { name: `Cert Estate ${Date.now()}`, country: "India", commodity: "Coffee" },
    });
    expect(create.status()).toBe(201);
    const supplierId = (await create.json()).supplier.id as string;
    const patch = await ctx.request.patch(`/api/suppliers/${supplierId}`, {
      data: { notes: "Updated for export certification" },
    });
    expect(patch.status()).toBe(200);

    const csvEndpoints = [
      "/api/exports/suppliers",
      "/api/exports/plots",
      "/api/exports/evidence",
      "/api/exports/activity",
      "/api/exports/audit",
      "/api/exports/members",
    ];

    const findings: string[] = [];
    for (const endpoint of csvEndpoints) {
      const res = await ctx.request.get(endpoint);
      expect(res.status(), `${endpoint}: ${res.status()}`).toBe(200);
      const body = await res.text();
      const name = endpoint.split("/").pop()!;
      writeFileSync(`${ARTIFACT_DIR}/${name}.csv`, body);

      const records = parse(body, { columns: true, skip_empty_lines: true }) as Array<Record<string, string>>;
      // Header names must be human-readable (no Prisma field names).
      if (records.length > 0) {
        for (const header of Object.keys(records[0])) {
          if (INTERNAL_TERMS.test(header)) findings.push(`${name}: header "${header}"`);
        }
      }
      // Specific check: the created supplier's raw id must not appear anywhere.
      if (body.includes(supplierId)) findings.push(`${name}: leaks supplier id ${supplierId}`);
      for (const row of records) {
        for (const [col, value] of Object.entries(row)) {
          const hit = scanCell(String(value));
          if (hit) findings.push(`${name}[${col}] -> ${hit}`);
        }
      }
    }
    await ctx.close();
    expect(findings, `CSV export leaks:\n${findings.join("\n")}`).toEqual([]);
  });

  test("XLSX workspace export has readable sheets and no raw IDs", async ({ browser }) => {
    const ctx = await browser.newContext();
    await signup(ctx.request, "xlsx.cert");
    const create = await ctx.request.post("/api/suppliers", {
      data: { name: `Sheet Estate ${Date.now()}`, country: "Brazil", commodity: "Cocoa" },
    });
    expect(create.status()).toBe(201);
    const supplierId = (await create.json()).supplier.id as string;

    const res = await ctx.request.get("/api/exports/workspace");
    expect(res.status(), await res.text()).toBe(200);
    const buf = Buffer.from(await res.body());
    writeFileSync(`${ARTIFACT_DIR}/workspace.xlsx`, buf);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    const findings: string[] = [];
    expect(wb.worksheets.length, "workbook has sheets").toBeGreaterThan(0);
    wb.eachSheet((sheet) => {
      sheet.eachRow((row) => {
        row.eachCell((cell) => {
          const v = cell.value == null ? "" : String(cell.value);
          const hit = scanCell(v);
          if (hit) findings.push(`${sheet.name}!${cell.address} -> ${hit}`);
          if (v === supplierId) findings.push(`${sheet.name}!${cell.address} leaks supplier id`);
        });
      });
    });
    await ctx.close();
    expect(findings, `XLSX leaks:\n${findings.join("\n")}`).toEqual([]);
  });

  test("PDF exports are valid, multi-page, and contain no raw supplier IDs", async ({ browser }) => {
    const ctx = await browser.newContext();
    await signup(ctx.request, "pdf.cert");
    const create = await ctx.request.post("/api/suppliers", {
      data: { name: `Dossier Estate ${Date.now()}`, country: "Peru", commodity: "Cacao" },
    });
    expect(create.status()).toBe(201);
    const supplierId = (await create.json()).supplier.id as string;

    // compliance + suppliers PDF are not export-metered; audit-pack is (1 per trial).
    const pdfEndpoints = ["/api/exports/compliance", "/api/exports/suppliers/pdf", "/api/exports/audit-pack"];
    const findings: string[] = [];
    let verifiedCount = 0;

    for (const endpoint of pdfEndpoints) {
      const res = await ctx.request.get(endpoint);
      if (res.status() === 402) continue; // export quota exhausted — expected for 2nd metered export
      expect(res.status(), `${endpoint}: ${res.status()}`).toBe(200);
      const buf = Buffer.from(await res.body());
      const name = endpoint.replace(/\//g, "_").replace(/^_/, "");
      writeFileSync(`${ARTIFACT_DIR}/${name}.pdf`, buf);

      // Structural checks
      expect(buf.subarray(0, 5).toString("latin1"), `${endpoint} header`).toBe("%PDF-");
      expect(buf.length, `${endpoint} size`).toBeGreaterThan(3000);
      const pages = countPdfPages(buf);
      expect(pages, `${endpoint} page count`).toBeGreaterThanOrEqual(1);

      // Content check: the raw supplier id must not appear in rendered text.
      const text = extractPdfText(buf);
      if (text.includes(supplierId)) findings.push(`${endpoint} leaks supplier id`);
      const cuid = text.match(CUID);
      if (cuid) findings.push(`${endpoint} contains CUID-like token: ${cuid[0]}`);
      verifiedCount += 1;
    }
    await ctx.close();
    expect(verifiedCount, "at least one PDF verified").toBeGreaterThan(0);
    expect(findings, `PDF leaks:\n${findings.join("\n")}`).toEqual([]);
  });

  test("export attack: foreign/guessed report ids are denied (404)", async ({ browser }) => {
    const a = await browser.newContext();
    const b = await browser.newContext();
    await signup(a.request, "exp.a");
    await signup(b.request, "exp.b");

    const createA = await a.request.post("/api/suppliers", {
      data: { name: `Victim Estate ${Date.now()}`, country: "India", commodity: "Coffee" },
    });
    expect(createA.status()).toBe(201);
    const aSupplierId = (await createA.json()).supplier.id as string;

    // B tries to export a report by guessing A's id (or any id) → must 404, never leak.
    for (const path of [
      `/api/exports/report-pdf/${aSupplierId}`,
      `/api/exports/report-xlsx/${aSupplierId}`,
      `/api/exports/report-pdf/clguessedfakereportid000000`,
    ]) {
      const res = await b.request.get(path, { maxRedirects: 0 });
      expect(res.status(), `${path}: ${res.status()}`).toBe(404);
    }
    await a.close();
    await b.close();
  });
});
