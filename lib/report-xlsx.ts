/**
 * Terravyr XLSX Report Engine — Executive Edition
 * Generates enterprise-grade branded spreadsheet exports using ExcelJS.
 *
 * Design targets: Deloitte ESG reports, PwC compliance exports.
 * Every workbook carries:
 *  - Branded cover sheet with live KPI metrics
 *  - KPI dashboard sheet with color-coded cells
 *  - Data sheets with conditional formatting (risk, status)
 *  - Frozen headers, auto-widths, print-ready layouts
 */

import ExcelJS from "exceljs";
import { LEGAL_DISCLAIMER } from "./report-pdf";
import { humanizeAction, humanizeRole, humanizeStatus, formatDate, formatDateTime } from "./labels";
import { docRef } from "./report-pdf";

export { humanizeAction, humanizeRole, humanizeStatus, docRef, formatDate, formatDateTime };

// ─── Brand colors (ARGB for ExcelJS) ──────────────────────────────────────
const XL = {
  green950:   "FF052e16",
  green800:   "FF166534",
  green600:   "FF16a34a",
  green100:   "FFdcfce7",
  green50:    "FFf0fdf4",
  lime300:    "FFd8f59c",
  amber50:    "FFfffbeb",
  amber700:   "FFb45309",
  red50:      "FFfef2f2",
  red700:     "FFdc2626",
  white:      "FFFFFFFF",
  zinc50:     "FFfafafa",
  zinc100:    "FFf4f4f5",
  zinc200:    "FFe4e4e7",
  zinc400:    "FFa1a1aa",
  zinc600:    "FF52525b",
  zinc800:    "FF27272a",
  zinc950:    "FF09090b",
} as const;

// ─── Response helpers ──────────────────────────────────────────────────────

export function xlsxFilename(label: string, date = new Date()) {
  const stamp = date.toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
  return `terravyr-${label}-${stamp}.xlsx`;
}

export function xlsxResponse(filename: string, buffer: Buffer) {
  return new Response(buffer as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

// ─── Sheet definition ──────────────────────────────────────────────────────

export interface XlsxSheet {
  name: string;
  headers: string[];
  rows: Array<Array<string | number | null | undefined>>;
  colWidths?: number[];
  /** Column indices (0-based) where risk conditional formatting applies */
  riskCols?: number[];
  /** Column indices (0-based) where status conditional formatting applies */
  statusCols?: number[];
  /** Column indices (0-based) where evidence % conditional formatting applies */
  evidenceCols?: number[];
}

// ─── Conditional formatting helpers ───────────────────────────────────────

function colLetter(idx: number) {
  // 0 → A, 1 → B, ... 25 → Z, 26 → AA
  let col = "";
  let n = idx + 1;
  while (n > 0) {
    n--;
    col = String.fromCharCode(65 + (n % 26)) + col;
    n = Math.floor(n / 26);
  }
  return col;
}

function applyRiskConditionalFormatting(ws: ExcelJS.Worksheet, colIdx: number, rowCount: number) {
  if (rowCount < 1) return;
  const col = colLetter(colIdx);
  const ref = `${col}2:${col}${rowCount + 1}`;

  for (const [text, bg, fg] of [
    ["High",   XL.red50,   XL.red700],
    ["Medium", XL.amber50, XL.amber700],
    ["Low",    XL.green50, XL.green800],
  ] as const) {
    ws.addConditionalFormatting({
      ref,
      rules: [
        {
          type: "containsText",
          operator: "containsText",
          text,
          priority: 1,
          style: {
            fill: { type: "pattern", pattern: "solid", fgColor: { argb: bg } },
            font: { color: { argb: fg }, bold: true },
          },
        } as ExcelJS.ConditionalFormattingRule,
      ],
    });
  }
}

function applyEvidenceConditionalFormatting(ws: ExcelJS.Worksheet, colIdx: number, rowCount: number) {
  if (rowCount < 1) return;
  const col = colLetter(colIdx);
  const ref = `${col}2:${col}${rowCount + 1}`;

  // Use cellIs with value ranges: green ≥80, amber 60-79, red <60
  const bands: Array<["greaterThanOrEqual" | "between" | "lessThan", string[], string]> = [
    ["greaterThanOrEqual", ["80"], XL.green100],
    ["between",            ["60", "79"], XL.amber50],
    ["lessThan",           ["60"], XL.red50],
  ];
  for (const [operator, formulae, bg] of bands) {
    ws.addConditionalFormatting({
      ref,
      rules: [
        {
          type: "cellIs",
          operator,
          formulae,
          priority: 1,
          style: {
            fill: { type: "pattern", pattern: "solid", fgColor: { argb: bg } },
          },
        } as ExcelJS.ConditionalFormattingRule,
      ],
    });
  }
}

// ─── Header row styling ────────────────────────────────────────────────────

function styleHeaderRow(ws: ExcelJS.Worksheet, dark = true) {
  const row = ws.getRow(1);
  row.font = { bold: true, color: { argb: dark ? XL.white : XL.zinc950 }, size: 10 };
  row.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: dark ? XL.green800 : XL.zinc100 },
  };
  row.alignment = { vertical: "middle", horizontal: "left", wrapText: false };
  row.height = 22;
  row.commit();
}

// ─── Executive workbook builder ────────────────────────────────────────────

export interface ExecutiveXlsxOptions {
  workspaceName: string;
  reportTitle: string;
  ref: string;
  kpi?: Array<{ label: string; value: string | number; note?: string }>;
  sheets: XlsxSheet[];
  generatedAt?: Date;
}

export async function buildExecutiveXlsx(opts: ExecutiveXlsxOptions): Promise<Buffer> {
  const { workspaceName, reportTitle, ref, kpi = [], sheets, generatedAt = new Date() } = opts;

  const wb = new ExcelJS.Workbook();
  wb.creator = "Terravyr Platform";
  wb.created = generatedAt;
  wb.modified = generatedAt;

  // ── Sheet 1: Cover ──────────────────────────────────────────────────────
  const cover = wb.addWorksheet("Overview");
  cover.columns = [
    { key: "a", width: 30 },
    { key: "b", width: 50 },
    { key: "c", width: 25 },
    { key: "d", width: 25 },
    { key: "e", width: 25 },
  ];

  // Brand header band (rows 1-3)
  for (let r = 1; r <= 3; r++) {
    const row = cover.getRow(r);
    row.height = r === 1 ? 28 : 18;
    for (let c = 1; c <= 5; c++) {
      const cell = cover.getCell(r, c);
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: XL.green950 } };
    }
    row.commit();
  }

  // Wordmark
  const titleCell = cover.getCell("A1");
  titleCell.value = "TERRAVYR";
  titleCell.font = { bold: true, size: 16, color: { argb: XL.white } };
  titleCell.alignment = { vertical: "middle" };

  const tagCell = cover.getCell("A2");
  tagCell.value = "Evidence Infrastructure for Regenerative Trade";
  tagCell.font = { size: 9, color: { argb: XL.lime300 } };

  const typeCell = cover.getCell("B1");
  typeCell.value = reportTitle;
  typeCell.font = { bold: true, size: 12, color: { argb: XL.lime300 } };
  typeCell.alignment = { vertical: "middle" };

  // Spacer row 4
  cover.getRow(4).height = 8;

  // Metadata block (rows 5-10)
  const metaRows: Array<[string, string]> = [
    ["Workspace",   workspaceName],
    ["Report",      reportTitle],
    ["Generated",   formatDateTime(generatedAt)],
    ["Reference",   ref],
    ["Classification", "Confidential"],
    ["Prepared by", "Terravyr Platform · terravyr.com"],
  ];

  let rowIdx = 5;
  for (const [label, value] of metaRows) {
    const r = cover.getRow(rowIdx);
    const labelCell = cover.getCell(rowIdx, 1);
    const valueCell = cover.getCell(rowIdx, 2);
    labelCell.value = label;
    labelCell.font = { size: 9, color: { argb: XL.zinc600 }, bold: true };
    valueCell.value = value;
    valueCell.font = { size: 9, color: { argb: XL.zinc800 } };
    r.height = 16;
    r.commit();
    rowIdx++;
  }

  // Spacer
  cover.getRow(rowIdx).height = 12;
  rowIdx++;

  // KPI metrics section
  if (kpi.length > 0) {
    const kpiHeader = cover.getRow(rowIdx);
    cover.getCell(rowIdx, 1).value = "KEY PERFORMANCE INDICATORS";
    cover.getCell(rowIdx, 1).font = { bold: true, size: 9, color: { argb: XL.green800 } };
    kpiHeader.height = 18;
    kpiHeader.commit();
    rowIdx++;

    // KPI column headers
    const kpiColRow = cover.getRow(rowIdx);
    kpiColRow.height = 18;
    const kpiAccents = [XL.green800, XL.green600, XL.amber700, XL.red700];
    kpi.forEach((item, i) => {
      const cell = cover.getCell(rowIdx, i + 1);
      cell.value = item.label.toUpperCase();
      cell.font = { size: 8, color: { argb: XL.white }, bold: true };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: kpiAccents[i % kpiAccents.length] } };
      cell.alignment = { horizontal: "center", vertical: "middle" };
    });
    kpiColRow.commit();
    rowIdx++;

    // KPI values
    const kpiValRow = cover.getRow(rowIdx);
    kpiValRow.height = 30;
    kpi.forEach((item, i) => {
      const cell = cover.getCell(rowIdx, i + 1);
      cell.value = item.value;
      cell.font = { size: 18, bold: true, color: { argb: kpiAccents[i % kpiAccents.length] } };
      cell.alignment = { horizontal: "center", vertical: "middle" };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: XL.zinc50 } };
    });
    kpiValRow.commit();
    rowIdx++;

    // KPI notes
    if (kpi.some((k) => k.note)) {
      const kpiNoteRow = cover.getRow(rowIdx);
      kpiNoteRow.height = 14;
      kpi.forEach((item, i) => {
        if (item.note) {
          const cell = cover.getCell(rowIdx, i + 1);
          cell.value = item.note;
          cell.font = { size: 8, color: { argb: XL.zinc400 }, italic: true };
          cell.alignment = { horizontal: "center" };
        }
      });
      kpiNoteRow.commit();
      rowIdx++;
    }

    rowIdx++;
  }

  // Disclaimer — includes due-diligence legal scope
  const disclaimerRow = cover.getRow(rowIdx);
  cover.getCell(rowIdx, 1).value =
    "NOTICE: This document was generated by the Terravyr platform for authorised use only. Unauthorised distribution is prohibited. " + LEGAL_DISCLAIMER;
  cover.getCell(rowIdx, 1).font = { size: 8, color: { argb: XL.zinc400 }, italic: true };
  disclaimerRow.height = 14;
  disclaimerRow.commit();

  // ── Data sheets ──────────────────────────────────────────────────────────
  for (const sheet of sheets) {
    const ws = wb.addWorksheet(sheet.name.slice(0, 31));

    ws.columns = sheet.headers.map((h, i) => ({
      header: h,
      key: `c${i}`,
      width: sheet.colWidths?.[i] ?? Math.max(h.length + 6, 14),
    }));

    styleHeaderRow(ws, true);

    for (let r = 0; r < sheet.rows.length; r++) {
      const row = sheet.rows[r];
      const wsRow = ws.addRow(row.map((v) => (v === null || v === undefined ? "" : v)));
      wsRow.height = 16;

      // Alternate row fill
      if (r % 2 === 1) {
        wsRow.eachCell((cell) => {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: XL.zinc50 } };
        });
      }
      wsRow.commit();
    }

    // Conditional formatting
    for (const colIdx of sheet.riskCols ?? []) {
      applyRiskConditionalFormatting(ws, colIdx, sheet.rows.length);
    }
    for (const colIdx of sheet.evidenceCols ?? []) {
      applyEvidenceConditionalFormatting(ws, colIdx, sheet.rows.length);
    }

    // Borders on header
    ws.getRow(1).eachCell((cell) => {
      cell.border = {
        bottom: { style: "medium", color: { argb: XL.green950 } },
      };
    });

    // Row-level disclaimer (compliance scope) — prevents downstream misinterpretation
    const noteRow = ws.addRow([LEGAL_DISCLAIMER]);
    noteRow.font = { size: 8, color: { argb: XL.zinc400 }, italic: true };
    noteRow.height = 18;
    noteRow.getCell(1).alignment = { horizontal: "left", wrapText: true };
    ws.mergeCells(noteRow.number, 1, noteRow.number, sheet.headers.length);
    noteRow.commit();

    // Freeze header
    ws.views = [{ state: "frozen", xSplit: 0, ySplit: 1 }];

    // Print settings
    ws.pageSetup = {
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.5, right: 0.5, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3 },
    };
    ws.headerFooter = {
      oddHeader: `&L&"Helvetica,Bold"TERRAVYR&R${workspaceName} · ${reportTitle}`,
      oddFooter: `&L${ref}&R&P of &N`,
    };
  }

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

// ─── Legacy builder (backwards-compatible) ────────────────────────────────

export async function buildXlsx(
  workspaceName: string,
  reportTitle: string,
  ref: string,
  sheets: XlsxSheet[],
  generatedAt = new Date(),
): Promise<Buffer> {
  return buildExecutiveXlsx({ workspaceName, reportTitle, ref, sheets, generatedAt });
}


