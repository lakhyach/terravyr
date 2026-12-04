import { test, expect, type BrowserContext } from "@playwright/test";
import zlib from "node:zlib";

/**
 * Phase 5 — Report generation, data integrity and regulatory-honesty regression.
 *
 * Permanent suite test (not a throwaway probe). Exercises the REAL report
 * workflow end-to-end against persisted, workspace-scoped synthetic records and
 * asserts on the ACTUAL downloaded bytes:
 *   - board-report persists a Report and returns a valid PDF (signature + type)
 *   - per-report PDF/XLSX render as genuine files for the stored report
 *   - PDF output text (hex-decoded from FlateDecode streams) carries the real
 *     source identities AND the legal disclaimer, and must NOT re-introduce an
 *     unsupported "certified" claim (regression guard for report-pdf L101)
 *   - compliance package payload equals the created supplier/plot/documents
 *   - cross-workspace reads and unknown ids on a funded workspace return 404
 *   - a draft EUDR DDS never asserts official filing / approval
 *
 * Entitlement note: a fresh signup lands on the "trial" plan (exports/month = 1)
 * and ONLY POST /api/compliance/exports meters usage; board/PDF/XLSX merely CHECK
 * the entitlement. Each metered export therefore uses its own workspace.
 */

function signupEmail(prefix: string) {
  return `${prefix}${Date.now()}${Math.round(Math.random() * 1e6)}@example.com`;
}

async function signupWorkspace(browser: import("@playwright/test").Browser, prefix: string) {
  const ctx: BrowserContext = await browser.newContext();
  const res = await ctx.request.post("/api/auth/signup", {
    multipart: {
      name: `${prefix} Operator`,
      email: signupEmail(prefix),
      password: "EvidencePass123!",
      company: `${prefix} Co ${Date.now()}`,
      commodity: "Coffee",
      region: "India, EU",
    },
    maxRedirects: 0,
  });
  expect([303, 409], await res.text()).toContain(res.status());
  return { req: ctx.request, ctx };
}

// Reconstruct readable text from a PDFKit (compress:true) PDF: inflate every
// /Length-bounded FlateDecode stream, then decode the WinAnsi <hex> and (...)
// operands inside each BT..ET block into characters.
function extractPdfText(buf: Buffer): string {
  const s = buf.toString("latin1");
  let content = "";
  const dictRe = /<<([\s\S]*?)>>\s*stream/g;
  let m: RegExpExecArray | null;
  while ((m = dictRe.exec(s))) {
    const lenMatch = m[1].match(/\/Length\s+(\d+)/);
    if (!lenMatch) { dictRe.lastIndex = m.index + m[0].length; continue; }
    let start = m.index + m[0].length;
    if (s[start] === "\r") start++;
    if (s[start] === "\n") start++;
    const length = parseInt(lenMatch[1], 10);
    const raw = Buffer.from(s.substr(start, length), "latin1");
    try { content += zlib.inflateSync(raw).toString("latin1") + "\n"; } catch { /* not flate */ }
    dictRe.lastIndex = start + length;
  }
  const decodeHex = (hex: string) => {
    if (hex.length % 2 || !/^[0-9A-Fa-f]+$/.test(hex)) return "";
    let o = "";
    for (let i = 0; i < hex.length; i += 2) {
      const c = parseInt(hex.substr(i, 2), 16);
      if (c === 0) continue;
      if (c < 32 || c > 126) return ""; // control byte -> not a WinAnsi text run
      o += String.fromCharCode(c);
    }
    return o;
  };
  const decodeLit = (lit: string) =>
    lit.replace(/\\([()\\])/g, "$1").replace(/\\n/g, " ").replace(/\\[0-7]{1,3}/g, "").replace(/[^\x20-\x7e]/g, "");
  let out = "";
  const btRe = /BT([\s\S]*?)ET/g;
  let b: RegExpExecArray | null;
  while ((b = btRe.exec(content))) {
    const tokRe = /<([0-9A-Fa-f]+)>|\(((?:\\.|[^\\()])*)\)/g;
    let t: RegExpExecArray | null;
    const line: string[] = [];
    while ((t = tokRe.exec(b[1]))) line.push(t[1] !== undefined ? decodeHex(t[1]) : decodeLit(t[2]));
    if (line.length) out += line.join("") + " ";
  }
  return out;
}

// Decode every entry of an in-memory ZIP (XLSX) so cell text can be compared
// against the PDF/JSON for cross-format consistency.
function extractZipText(buf: Buffer): string {
  let out = "";
  let i = 0;
  while (true) {
    const idx = buf.indexOf(Buffer.from([0x50, 0x4b, 0x03, 0x04]), i); // PK\x03\x04
    if (idx < 0) break;
    const method = buf.readUInt16LE(idx + 8);
    const compSize = buf.readUInt32LE(idx + 18);
    const nameLen = buf.readUInt16LE(idx + 26);
    const extraLen = buf.readUInt16LE(idx + 28);
    const dataStart = idx + 30 + nameLen + extraLen;
    const data = buf.subarray(dataStart, dataStart + compSize);
    try {
      if (method === 8) out += zlib.inflateRawSync(data).toString("utf8");
      else if (method === 0) out += data.toString("utf8");
    } catch { /* skip undecodable entry */ }
    i = dataStart + compSize;
  }
  return out;
}

test.describe("Report generation integrity & regulatory honesty", () => {
  test("generated PDF/XLSX/board/compliance match source data and stay honest", async ({ browser }) => {
    test.setTimeout(180_000);
    const a = await signupWorkspace(browser, "rptA");
    const req = a.req;

    // Deterministic source records through the real application workflow.
    const unique = `${Date.now()}`;
    const supplierName = `Integrity Estate ${unique}`;
    const sup = await req.post("/api/suppliers", { data: { name: supplierName, country: "India", commodity: "Coffee" } });
    expect(sup.status()).toBe(201);
    const supplier = (await sup.json()).supplier;

    const plotRes = await req.post("/api/plots", {
      data: { supplierId: supplier.id, crop: `Arabica${unique}`, latitude: 12.34, longitude: 56.78, hectares: 42.5, deforestationRisk: "Low" },
    });
    expect(plotRes.status()).toBe(201);

    const linked = await req.post("/api/evidence", { data: { title: `Geo Polygon ${unique}`, type: "boundary", supplierId: supplier.id } });
    const unlinked = await req.post("/api/evidence", { data: { title: `Unlinked Doc ${unique}`, type: "declaration" } });
    expect(linked.status()).toBe(201);
    expect(unlinked.status()).toBe(201);

    // Board report: real generation that also persists a Report record.
    const board = await req.post("/api/exports/board-report", { data: {} });
    const boardBuf = await board.body();
    expect(board.status()).toBe(200);
    expect(board.headers()["content-type"]).toContain("application/pdf");
    expect(boardBuf.subarray(0, 5).toString("latin1")).toBe("%PDF-");

    const listing = await req.get("/api/reports");
    expect(listing.ok()).toBeTruthy();
    const reports = (await listing.json()).reports as { type: string; id: string }[];
    const boardReport = reports.find((r) => r.type === "board_report");
    expect(boardReport, "board-report must persist a Report record").toBeTruthy();
    const id: string = boardReport!.id;

    // Per-report PDF: valid file, and OUTPUT text carries source + disclaimer.
    const pdf = await req.get(`/api/exports/report-pdf/${id}`);
    const pdfBuf = await pdf.body();
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()["content-type"]).toContain("application/pdf");
    expect(pdfBuf.subarray(0, 5).toString("latin1")).toBe("%PDF-");

    const text = extractPdfText(pdfBuf);
    expect(text.length, "PDF text extraction must yield readable content").toBeGreaterThan(200);
    // PDF table columns are narrow, so a long value wraps across lines and the
    // extractor inserts a break. Compare on a whitespace-collapsed view: the
    // exact character sequence must still be present (wrap-insensitive).
    const flat = text.replace(/\s+/g, "").toLowerCase();
    // Source-data integrity: created identities survive into the artifact.
    expect(flat, "supplier identity must appear in PDF").toContain(supplierName.toLowerCase().replace(/\s+/g, ""));
    expect(flat).toContain("india");
    expect(flat, "plot crop must appear in PDF").toContain(`arabica${unique}`.toLowerCase());
    expect(flat, "plot hectares must appear in PDF").toContain("42.5ha");
    // Regulatory honesty: the disclaimer is present and no unsupported claim.
    expect(flat).toContain("notalegaldetermination");
    expect(flat, "regression guard: no unsupported 'certified' claim").not.toContain("certified");

    // Per-report XLSX: valid Office Open XML file, and the same source identity
    // appears in the spreadsheet as in the PDF (cross-format consistency).
    const xlsx = await req.get(`/api/exports/report-xlsx/${id}`);
    const xbuf = await xlsx.body();
    expect(xlsx.status()).toBe(200);
    expect(xlsx.headers()["content-type"]).toContain("spreadsheetml");
    expect(xbuf.subarray(0, 2).toString("latin1")).toBe("PK");
    const xtext = extractZipText(xbuf);
    expect(xtext, "XLSX cells must carry the same supplier identity as the PDF").toContain(supplierName);

    // Compliance package payload equals the source records (this meters A once).
    const cp = await req.post("/api/compliance/exports", { data: { format: "compliance_package" } });
    expect(cp.ok()).toBeTruthy();
    type Row = { name?: string; country?: string; crop?: string; hectares?: number; title?: string; supplier?: unknown };
    const pl = (await cp.json()).payload as { suppliers: Row[]; plots: Row[]; documents: Row[] };
    expect(pl.suppliers.find((x) => x.name === supplierName)?.country).toBe("India");
    expect(pl.plots.find((x) => x.crop === `Arabica${unique}`)?.hectares).toBe(42.5);
    expect(pl.documents.length).toBe(2);
    expect(pl.documents.find((x) => x.title === `Unlinked Doc ${unique}`)?.supplier ?? null).toBeFalsy();

    // Cross-tenant + unknown-id isolation on a separate, funded workspace.
    const b = await signupWorkspace(browser, "rptB");
    const crossTenant = await b.req.get(`/api/exports/report-pdf/${id}`);
    expect(crossTenant.status(), "other workspace must not read A's report").toBe(404);
    const unknownId = await b.req.get(`/api/exports/report-pdf/${crypto.randomUUID()}`);
    expect(unknownId.status(), "unknown id on a funded workspace is 404").toBe(404);

    // Draft EUDR DDS must never claim official filing / competent-authority approval.
    const dds = await b.req.post("/api/compliance/exports", { data: { format: "eudr_dds" } });
    expect(dds.ok()).toBeTruthy();
    const ddsStr = JSON.stringify((await dds.json()).payload).toLowerCase();
    for (const claim of ["officially filed", "filing confirmed", "approved by the competent authority", "certified compliant"]) {
      expect(ddsStr, `DDS must not assert "${claim}"`).not.toContain(claim);
    }

    await a.ctx.close();
    await b.ctx.close();
  });
});
