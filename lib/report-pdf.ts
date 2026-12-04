/**
 * Terravyr PDF Report Engine
 * Generates professionally branded compliance documents using PDFKit.
 *
 * All customer-facing exports are produced here — never raw JSON or
 * unformatted CSV. Every document carries Terravyr brand identity,
 * structured sections, page numbering, and digital verification.
 *
 * Label utilities (humanizeAction, humanizeStatus, etc.) live in lib/labels.ts
 * so they can be safely imported by client components. This file re-exports
 * them for backwards compatibility.
 */

// Re-export all label utilities from the isomorphic labels module
export {
  ACTION_LABELS,
  humanizeAction,
  humanizeRole,
  humanizeStatus,
  humanizeRisk,
  humanizeReportType,
  humanizeReportStatus,
  confidenceLabel,
  formatDate,
  formatDateTime,
} from "./labels";

import PDFDocument from "pdfkit";
import { createHash } from "node:crypto";
import { formatDate, confidenceLabel as _confidenceLabel } from "./labels";

// ─── Brand tokens ──────────────────────────────────────────────────────────
const BRAND = {
  // Colour palette
  ink: "#0a0f0d",         // near-black text
  green: "#14532d",       // Terravyr primary green
  greenLight: "#166534",  // slightly lighter green
  greenMid: "#4ade80",    // accent green for highlights
  greenFaint: "#f0fdf4",  // very light green background
  zinc100: "#f4f4f5",
  zinc200: "#e4e4e7",
  zinc300: "#d4d4d8",
  zinc400: "#a1a1aa",
  zinc500: "#71717a",
  zinc600: "#52525b",
  zinc800: "#27272a",
  white: "#ffffff",

  // Typography scale (pt)
  fontXs: 7,
  fontSm: 8.5,
  fontBase: 10,
  fontMd: 12,
  fontLg: 16,
  fontXl: 22,
  font2xl: 32,
  font3xl: 48,

  // Spacing
  margin: 48,
  marginY: 52,
  lineHeight: 1.55,
  pageWidth: 595.28,   // A4 width pts
  pageHeight: 841.89,  // A4 height pts
  contentWidth: 595.28 - 48 * 2,  // margin both sides
};



export const LEGAL_DISCLAIMER = "Prepared for due diligence under Reg. 2023/1115, not a legal determination or filing confirmation.";

/**
 * Short human-friendly reference (8-char hex derived from workspaceId+type+timestamp).
 * NOT a security hash — for filing-cabinet lookup only.
 */
export function shortRef(type: string, workspaceId: string): string {
  const stamp = new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
  const suffix = workspaceId.slice(-6).toUpperCase();
  return `TVR-${type.toUpperCase()}-${stamp}-${suffix}`;
}

/** Legacy alias — retained for backward compat. */
export const docRef = shortRef;

/**
 * Canonical SHA-256 verification hash.
 * Deterministic: same canonical JSON → same 64-char lowercase hex.
 * Generate from a stable, sorted-key serialization of the audit-pack payload.
 */
export function verificationHash(payload: string): string {
  return createHash("sha256").update(payload, "utf8").digest("hex");
}

/**
 * Canonicalize an arbitrary value for hashing: stable JSON with sorted keys,
 * ISO dates, and no whitespace variance. Use for audit-pack payloads.
 */
export function canonicalize(value: unknown): string {
  return JSON.stringify(canonicalValue(value));
}

function canonicalValue(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(canonicalValue);
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) {
      sorted[key] = canonicalValue(obj[key]);
    }
    return sorted;
  }
  return value;
}

/** SHA-256 of a canonicalized value (object/array/string). */
export function verificationHashFor(value: unknown): string {
  const canonical = typeof value === "string" ? value : canonicalize(value);
  return verificationHash(canonical);
}

// ─── PDF builder class ─────────────────────────────────────────────────────

export interface ReportMeta {
  title: string;
  subtitle?: string;
  workspaceName: string;
  preparedFor?: string;
  classification?: string;
  docRef: string;
  generatedAt: Date;
  /** Optional KPI metrics rendered as a visual strip on the cover page */
  kpi?: {
    readiness?: number;        // 0–100 %
    highRiskPlots?: number;
    suppliers?: number;
    complianceStatus?: string; // e.g. "Partially Compliant"
  };
}

export class TerravyrPDF {
  private doc: InstanceType<typeof PDFDocument>;
  private pageNum = 0;
  private y = 0;
  private meta: ReportMeta;
  private chunks: Buffer[] = [];

  constructor(meta: ReportMeta) {
    this.meta = meta;
    this.doc = new PDFDocument({
      size: "A4",
      margin: BRAND.margin,
      info: {
        Title: meta.title,
        Author: "Terravyr Platform",
        Creator: "Terravyr · terravyr.com",
        Subject: meta.subtitle ?? meta.title,
        Keywords: "terravyr compliance evidence audit",
        CreationDate: meta.generatedAt,
      },
      autoFirstPage: false,
    });

    this.doc.on("data", (chunk: Buffer) => this.chunks.push(chunk));
  }

  // ── Page management ──────────────────────────────────────────────────────

  addPage(skipHeader = false) {
    this.pageNum++;
    this.doc.addPage({ size: "A4", margin: BRAND.margin });
    this.y = BRAND.marginY;
    if (!skipHeader) this.drawPageHeader();
    return this;
  }

  private drawPageHeader() {
    // Top rule
    this.doc
      .rect(BRAND.margin, 28, BRAND.contentWidth, 1.5)
      .fill(BRAND.green);

    // Terravyr wordmark
    this.doc
      .fillColor(BRAND.green)
      .font("Helvetica-Bold")
      .fontSize(BRAND.fontSm)
      .text("TERRAVYR", BRAND.margin, 36, { continued: false });

    // Report title in header
    this.doc
      .fillColor(BRAND.zinc500)
      .font("Helvetica")
      .fontSize(BRAND.fontXs)
      .text(this.meta.title.toUpperCase(), BRAND.margin + 62, 37.5, {
        width: BRAND.contentWidth - 120,
        align: "right",
      });

    // Bottom rule of header
    this.doc
      .rect(BRAND.margin, 46, BRAND.contentWidth, 0.5)
      .fill(BRAND.zinc300);

    this.y = 62;
  }

  private drawPageFooter() {
    const footerY = BRAND.pageHeight - 36;

    this.doc
      .rect(BRAND.margin, footerY - 8, BRAND.contentWidth, 0.5)
      .fill(BRAND.zinc300);

    this.doc
      .fillColor(BRAND.zinc400)
      .font("Helvetica")
      .fontSize(BRAND.fontXs)
      .text(
        `Terravyr · ${this.meta.workspaceName} · Generated ${this.meta.generatedAt.toISOString().slice(0, 10)}`,
        BRAND.margin,
        footerY,
        { width: BRAND.contentWidth * 0.6, align: "left" },
      );

    const classification = this.meta.classification ?? "Confidential";
    this.doc
      .fillColor(BRAND.zinc400)
      .font("Helvetica")
      .fontSize(BRAND.fontXs)
      .text(
        `${classification.toUpperCase()}   ·   Page ${this.pageNum}   ·   Ref: ${this.meta.docRef}`,
        BRAND.margin + BRAND.contentWidth * 0.4,
        footerY,
        { width: BRAND.contentWidth * 0.6, align: "right" },
      );
  }

  // ── Cover page ────────────────────────────────────────────────────────────

  addCoverPage() {
    this.pageNum++;
    this.doc.addPage({ size: "A4", margin: 0 });

    // Dark background top band
    this.doc
      .rect(0, 0, BRAND.pageWidth, 308)
      .fill(BRAND.green);

    // ── Decorative geometry ────────────────────────────────────────────
    // Large primary circle (top-right, partially off-page)
    this.doc
      .circle(BRAND.pageWidth - 30, 140, 165)
      .fill("rgba(255,255,255,0.06)");
    // Secondary circle (inner, offset)
    this.doc
      .circle(BRAND.pageWidth - 50, 100, 90)
      .fill("rgba(255,255,255,0.05)");
    // Lime accent dot
    this.doc
      .circle(BRAND.margin + 2, 114, 7)
      .fill(BRAND.greenMid);
    // Subtle dot matrix (light)
    for (let col = 0; col < 8; col++) {
      for (let row = 0; row < 5; row++) {
        this.doc
          .circle(col * 42 + 26, row * 44 + 25, 0.8)
          .fill("rgba(255,255,255,0.07)");
      }
    }

    // Terravyr wordmark
    this.doc
      .fillColor(BRAND.white)
      .font("Helvetica-Bold")
      .fontSize(26)
      .text("TERRAVYR", BRAND.margin, 48);

    // Tagline
    this.doc
      .fillColor("rgba(255,255,255,0.48)")
      .font("Helvetica")
      .fontSize(BRAND.fontSm)
      .text("Evidence Infrastructure for Regenerative Trade", BRAND.margin, 80);

    // Divider line
    this.doc
      .rect(BRAND.margin, 102, 64, 2)
      .fill(BRAND.greenMid);

    // Report title
    const titleFontSize = this.meta.title.length > 40 ? BRAND.fontXl : BRAND.font2xl;
    this.doc
      .fillColor(BRAND.white)
      .font("Helvetica-Bold")
      .fontSize(titleFontSize)
      .text(this.meta.title, BRAND.margin, 120, { width: BRAND.contentWidth, lineGap: 4 });

    if (this.meta.subtitle) {
      this.doc
        .fillColor("rgba(255,255,255,0.65)")
        .font("Helvetica")
        .fontSize(BRAND.fontMd)
        .text(this.meta.subtitle, BRAND.margin, this.doc.y + 10, { width: BRAND.contentWidth });
    }

    // ── KPI metrics strip at bottom of green band ────────────────────────
    const kpi = this.meta.kpi;
    const kpiY = 252;
    if (kpi) {
      // Semi-transparent divider
      this.doc
        .rect(BRAND.margin, kpiY, BRAND.contentWidth, 0.5)
        .fill("rgba(255,255,255,0.15)");

      const kpiItems: Array<{ label: string; value: string; sub?: string }> = [];
      if (kpi.readiness !== undefined)
        kpiItems.push({
          label: "EVIDENCE READINESS",
          value: `${kpi.readiness}%`,
          sub: kpi.readiness >= 80 ? "High" : kpi.readiness >= 60 ? "Medium" : "Low",
        });
      if (kpi.suppliers !== undefined)
        kpiItems.push({ label: "REGISTERED SUPPLIERS", value: String(kpi.suppliers) });
      if (kpi.highRiskPlots !== undefined)
        kpiItems.push({
          label: "HIGH-RISK PLOTS",
          value: String(kpi.highRiskPlots),
          sub: kpi.highRiskPlots > 0 ? "Require review" : "None identified",
        });
      if (kpi.complianceStatus)
        kpiItems.push({ label: "COMPLIANCE STATUS", value: kpi.complianceStatus });

      const kpiColW = BRAND.pageWidth / Math.max(kpiItems.length, 1);
      kpiItems.forEach((item, i) => {
        const kx = i * kpiColW;
        if (i > 0) {
          this.doc
            .rect(kx, kpiY + 8, 0.5, 50)
            .fill("rgba(255,255,255,0.12)");
        }
        this.doc
          .fillColor("rgba(255,255,255,0.48)")
          .font("Helvetica")
          .fontSize(BRAND.fontXs)
          .text(item.label, kx + 20, kpiY + 12, { width: kpiColW - 24, lineBreak: false });
        this.doc
          .fillColor(BRAND.white)
          .font("Helvetica-Bold")
          .fontSize(24)
          .text(item.value, kx + 20, kpiY + 24, { width: kpiColW - 24, lineBreak: false });
        if (item.sub) {
          this.doc
            .fillColor("rgba(255,255,255,0.55)")
            .font("Helvetica")
            .fontSize(BRAND.fontXs)
            .text(item.sub, kx + 20, kpiY + 50, { width: kpiColW - 24, lineBreak: false });
        }
      });
    }

    // White content area — structured in two columns for density
    const whiteY = kpi ? 320 : 310;

    // ── Left column: metadata ────────────────────────────────────────────
    const metaLeft = BRAND.margin;
    const metaRight = BRAND.margin + BRAND.contentWidth / 2 + 10;
    const metaItems = [
      { label: "Workspace",           value: this.meta.workspaceName },
      ...(this.meta.preparedFor ? [{ label: "Prepared for", value: this.meta.preparedFor }] : []),
      { label: "Generated",           value: formatDate(this.meta.generatedAt) },
      { label: "Document reference",  value: this.meta.docRef },
      { label: "Classification",      value: this.meta.classification ?? "Confidential" },
    ];

    // Split metadata into two columns
    const half = Math.ceil(metaItems.length / 2);
    const leftMeta  = metaItems.slice(0, half);
    const rightMeta = metaItems.slice(half);
    const metaColW  = (BRAND.contentWidth - 24) / 2;
    let metaY = whiteY + 30;

    const drawMetaItem = (item: { label: string; value: string }, x: number, y: number) => {
      this.doc
        .fillColor(BRAND.zinc400)
        .font("Helvetica")
        .fontSize(BRAND.fontXs)
        .text(item.label.toUpperCase(), x, y, { width: metaColW, lineBreak: false });
      this.doc
        .fillColor(BRAND.ink)
        .font("Helvetica-Bold")
        .fontSize(BRAND.fontSm)
        .text(item.value, x, y + 10, { width: metaColW - 4, lineBreak: false });
    };

    const maxRows = Math.max(leftMeta.length, rightMeta.length);
    for (let i = 0; i < maxRows; i++) {
      if (leftMeta[i])  drawMetaItem(leftMeta[i],  metaLeft,  metaY + i * 28);
      if (rightMeta[i]) drawMetaItem(rightMeta[i], metaRight, metaY + i * 28);
    }
    metaY += maxRows * 28 + 12;

    // ── Divider ──────────────────────────────────────────────────────────
    this.doc.rect(BRAND.margin, metaY, BRAND.contentWidth, 0.5).fill(BRAND.zinc200);
    metaY += 16;

    // ── Compliance snapshot (uses kpi data) ──────────────────────────────
    if (kpi) {
      const snapLeft  = BRAND.margin;
      const snapRight = BRAND.margin + BRAND.contentWidth * 0.52;

      // Left: readiness gauge bar
      this.doc
        .fillColor(BRAND.zinc500)
        .font("Helvetica")
        .fontSize(BRAND.fontXs)
        .text("EVIDENCE READINESS", snapLeft, metaY, { lineBreak: false });
      const gaugeW = BRAND.contentWidth * 0.44;
      const gaugeReadiness = kpi.readiness ?? 0;
      const gaugeColor =
        gaugeReadiness >= 80 ? BRAND.green : gaugeReadiness >= 60 ? "#b45309" : "#dc2626";
      this.doc.rect(snapLeft, metaY + 12, gaugeW, 7).fill(BRAND.zinc200);
      const fillW2 = Math.round((gaugeReadiness / 100) * gaugeW);
      if (fillW2 > 0) this.doc.rect(snapLeft, metaY + 12, fillW2, 7).fill(gaugeColor);
      this.doc
        .fillColor(gaugeColor)
        .font("Helvetica-Bold")
        .fontSize(20)
        .text(`${gaugeReadiness}%`, snapLeft, metaY + 24, { lineBreak: false });
      this.doc
        .fillColor(BRAND.zinc400)
        .font("Helvetica")
        .fontSize(BRAND.fontXs)
        .text(
          gaugeReadiness >= 80 ? "HIGH — Buyer ready" : gaugeReadiness >= 60 ? "MEDIUM — Improvement needed" : "LOW — Action required",
          snapLeft,
          metaY + 46,
          { lineBreak: false },
        );

      // Right: risk + compliance status
      this.doc
        .fillColor(BRAND.zinc500)
        .font("Helvetica")
        .fontSize(BRAND.fontXs)
        .text("COMPLIANCE STATUS", snapRight, metaY, { lineBreak: false });
      const cStatusColor =
        (kpi.complianceStatus ?? "").includes("Non") ? "#dc2626"
        : (kpi.complianceStatus ?? "").includes("Partial") ? "#b45309"
        : BRAND.green;
      this.doc
        .fillColor(cStatusColor)
        .font("Helvetica-Bold")
        .fontSize(16)
        .text(kpi.complianceStatus ?? "—", snapRight, metaY + 14, { lineBreak: false });

      const rightW = BRAND.contentWidth - BRAND.contentWidth * 0.52 - 4;
      if (kpi.highRiskPlots !== undefined) {
        this.doc
          .fillColor(kpi.highRiskPlots > 0 ? "#dc2626" : BRAND.green)
          .font("Helvetica-Bold")
          .fontSize(BRAND.fontXs)
          .text(
            kpi.highRiskPlots > 0
              ? `⚠  ${kpi.highRiskPlots} high-risk plot${kpi.highRiskPlots !== 1 ? "s" : ""} require attention`
              : "✓  No high-risk plots identified",
            snapRight,
            metaY + 36,
            { width: rightW, lineBreak: false },
          );
      }
      if (kpi.suppliers !== undefined) {
        this.doc
          .fillColor(BRAND.zinc500)
          .font("Helvetica")
          .fontSize(BRAND.fontXs)
          .text(`${kpi.suppliers} supplier${kpi.suppliers !== 1 ? "s" : ""} registered`, snapRight, metaY + 50, {
            width: rightW,
            lineBreak: false,
          });
      }

      metaY += 68;

      // Divider
      this.doc.rect(BRAND.margin, metaY, BRAND.contentWidth, 0.5).fill(BRAND.zinc200);
      metaY += 14;
    }

    // ── Report navigation strip (section overview) ────────────────────────
    this.doc
      .fillColor(BRAND.zinc400)
      .font("Helvetica")
      .fontSize(BRAND.fontXs)
      .text("REPORT STRUCTURE", BRAND.margin, metaY, { lineBreak: false });
    metaY += 12;

    const navSections = [
      "Executive Summary", "Compliance Scorecard", "Supplier Intelligence",
      "Plot Intelligence", "Evidence Intelligence", "Risk Assessment",
      "Recommendations", "Appendix A · Plots", "Appendix B · Evidence",
      "Appendix C · Activity", "Appendix D · Authenticity",
    ];
    const navColW = (BRAND.contentWidth - 8) / 3;
    navSections.forEach((sec, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const nx  = BRAND.margin + col * (navColW + 4);
      const ny  = metaY + row * 14;
      this.doc
        .fillColor(BRAND.greenLight)
        .font("Helvetica-Bold")
        .fontSize(BRAND.fontXs)
        .text(`${String(i + 1).padStart(2, "0")}`, nx, ny, { width: 18, lineBreak: false });
      this.doc
        .fillColor(BRAND.zinc600)
        .font("Helvetica")
        .fontSize(BRAND.fontXs)
        .text(sec, nx + 20, ny, { width: navColW - 20, lineBreak: false });
    });
    metaY += Math.ceil(navSections.length / 3) * 14 + 8;

    // Bottom strip
    const stripY = BRAND.pageHeight - 52;
    this.doc
      .rect(0, stripY, BRAND.pageWidth, 52)
      .fill(BRAND.zinc100);
    this.doc
      .fillColor(BRAND.zinc500)
      .font("Helvetica")
      .fontSize(BRAND.fontXs)
      .text(
        `This document was generated by the Terravyr platform and is intended solely for the use of ${this.meta.workspaceName}. ` +
        `Unauthorized distribution is prohibited. Document ID: ${this.meta.docRef}. ` +
        LEGAL_DISCLAIMER,
        BRAND.margin,
        stripY + 14,
        { width: BRAND.contentWidth, lineGap: 2 },
      );

    this.y = metaY + 8;
    return this;
  }

  // ── Section heading ───────────────────────────────────────────────────────

  sectionHeading(title: string, subtitle?: string) {
    this.checkPageBreak(52);

    this.doc
      .rect(BRAND.margin, this.y, BRAND.contentWidth, 32)
      .fill(BRAND.green);

    this.doc
      .fillColor(BRAND.white)
      .font("Helvetica-Bold")
      .fontSize(BRAND.fontBase)
      .text(title.toUpperCase(), BRAND.margin + 12, this.y + 10, {
        width: BRAND.contentWidth - 24,
      });

    this.y += 38;

    if (subtitle) {
      this.doc
        .fillColor(BRAND.zinc500)
        .font("Helvetica")
        .fontSize(BRAND.fontSm)
        .text(subtitle, BRAND.margin, this.y, { width: BRAND.contentWidth, lineGap: 2 });
      this.y += this.doc.heightOfString(subtitle, { width: BRAND.contentWidth }) + 12;
    }

    return this;
  }

  // ── Paragraph ─────────────────────────────────────────────────────────────

  paragraph(text: string, options?: { color?: string; size?: number; bold?: boolean }) {
    this.checkPageBreak(32);
    const color = options?.color ?? BRAND.zinc600;
    const size = options?.size ?? BRAND.fontBase;
    const font = options?.bold ? "Helvetica-Bold" : "Helvetica";

    this.doc
      .fillColor(color)
      .font(font)
      .fontSize(size)
      .text(text, BRAND.margin, this.y, { width: BRAND.contentWidth, lineGap: 3 });

    this.y += this.doc.heightOfString(text, { width: BRAND.contentWidth }) + 10;
    return this;
  }

  // ── Key metric row ─────────────────────────────────────────────────────────

  metricRow(metrics: Array<{ label: string; value: string | number; note?: string }>) {
    this.checkPageBreak(72);
    const colWidth = BRAND.contentWidth / metrics.length;

    metrics.forEach((metric, i) => {
      const x = BRAND.margin + i * colWidth;

      this.doc
        .rect(x, this.y, colWidth - 6, 60)
        .fill(i % 2 === 0 ? BRAND.greenFaint : BRAND.zinc100);

      this.doc
        .fillColor(BRAND.zinc500)
        .font("Helvetica")
        .fontSize(BRAND.fontXs)
        .text(metric.label.toUpperCase(), x + 10, this.y + 10, { width: colWidth - 22 });

      this.doc
        .fillColor(BRAND.green)
        .font("Helvetica-Bold")
        .fontSize(BRAND.fontXl)
        .text(String(metric.value), x + 10, this.y + 22, { width: colWidth - 22 });

      if (metric.note) {
        this.doc
          .fillColor(BRAND.zinc400)
          .font("Helvetica")
          .fontSize(BRAND.fontXs)
          .text(metric.note, x + 10, this.y + 48, { width: colWidth - 22 });
      }
    });

    this.y += 70;
    return this;
  }

  // ── Data table ────────────────────────────────────────────────────────────

  table(
    headers: string[],
    rows: Array<Array<string | number | null>>,
    options?: { colWidths?: number[]; alternateRows?: boolean },
  ) {
    const colWidths = options?.colWidths ?? headers.map(() => BRAND.contentWidth / headers.length);
    const rowHeight = 19;
    const headerHeight = 23;
    const alternate = options?.alternateRows ?? true;

    // Check we have enough space for the header + at least 3 rows
    this.checkPageBreak(headerHeight + rowHeight * 3);

    // Header row
    this.doc
      .rect(BRAND.margin, this.y, BRAND.contentWidth, headerHeight)
      .fill(BRAND.green);

    let colX = BRAND.margin;
    headers.forEach((header, i) => {
      this.doc
        .fillColor(BRAND.white)
        .font("Helvetica-Bold")
        .fontSize(BRAND.fontXs)
        .text(header.toUpperCase(), colX + 6, this.y + 8, {
          width: colWidths[i] - 10,
          lineBreak: false,
        });
      colX += colWidths[i];
    });
    this.y += headerHeight;

    // Data rows
    rows.forEach((row, rowIndex) => {
      this.checkPageBreak(rowHeight + 4);
      const bgColor = alternate && rowIndex % 2 === 1 ? BRAND.zinc100 : BRAND.white;

      this.doc
        .rect(BRAND.margin, this.y, BRAND.contentWidth, rowHeight)
        .fill(bgColor);

      // Bottom border
      this.doc
        .rect(BRAND.margin, this.y + rowHeight - 0.5, BRAND.contentWidth, 0.5)
        .fill(BRAND.zinc300);

      colX = BRAND.margin;
      row.forEach((cell, i) => {
        const cellText = cell === null || cell === undefined ? "—" : String(cell);
        this.doc
          .fillColor(BRAND.zinc800)
          .font("Helvetica")
          .fontSize(BRAND.fontXs)
          .text(cellText, colX + 6, this.y + 7, {
            width: colWidths[i] - 10,
            lineBreak: false,
          });
        colX += colWidths[i];
      });

      this.y += rowHeight;
    });

    // Bottom rule
    this.doc
      .rect(BRAND.margin, this.y, BRAND.contentWidth, 1)
      .fill(BRAND.green);
    this.y += 16;

    return this;
  }

  // ── Authenticity block ────────────────────────────────────────────────────

  authenticityBlock(hash: string) {
    this.checkPageBreak(100);
    const blockY = this.y;

    this.doc
      .rect(BRAND.margin, blockY, BRAND.contentWidth, 90)
      .stroke(BRAND.zinc300);

    this.doc
      .rect(BRAND.margin, blockY, 4, 90)
      .fill(BRAND.green);

    this.doc
      .fillColor(BRAND.green)
      .font("Helvetica-Bold")
      .fontSize(BRAND.fontSm)
      .text("DOCUMENT AUTHENTICITY", BRAND.margin + 16, blockY + 12);

    const items = [
      ["Document Reference", this.meta.docRef],
      ["Verification Hash (SHA-256)", hash],
      ["Generated by", "Terravyr Platform · terravyr.com"],
      ["Timestamp", this.meta.generatedAt.toISOString()],
      ["Classification", this.meta.classification ?? "Confidential"],
      ["Legal disclaimer", LEGAL_DISCLAIMER],
    ];

    let itemY = blockY + 26;
    for (const [label, value] of items) {
      this.doc
        .fillColor(BRAND.zinc400)
        .font("Helvetica")
        .fontSize(BRAND.fontXs)
        .text(`${label}:`, BRAND.margin + 16, itemY)
        .fillColor(BRAND.zinc800)
        .font("Helvetica-Bold")
        .text(value, BRAND.margin + 110, itemY, { width: BRAND.contentWidth - 130 });
      itemY += 12;
    }

    this.y = blockY + 100;
    return this;
  }

  // ── Visual: horizontal bar chart ───────────────────────────────────────

  horizontalBarChart(
    items: Array<{ label: string; value: number; maxValue?: number; color?: string }>,
    options?: { title?: string; unit?: string },
  ) {
    if (items.length === 0) return this;
    const max = Math.max(...items.map((i) => i.maxValue ?? i.value), 1);
    const barH = 12;
    const gap = 8;
    const labelW = 140;
    const valW = 42;
    const barW = BRAND.contentWidth - labelW - valW - 8;
    const needed = items.length * (barH + gap) + (options?.title ? 22 : 0) + 20;

    this.checkPageBreak(needed);

    if (options?.title) {
      this.doc
        .fillColor(BRAND.zinc500)
        .font("Helvetica-Bold")
        .fontSize(BRAND.fontXs)
        .text(options.title.toUpperCase(), BRAND.margin, this.y, { width: BRAND.contentWidth });
      this.y += 18;
    }

    for (const item of items) {
      const barX = BRAND.margin + labelW;
      const fillRatio = max > 0 ? item.value / max : 0;
      const fillW = Math.max(fillRatio * barW, item.value > 0 ? 2 : 0);
      const color = item.color ?? BRAND.green;

      this.doc
        .fillColor(BRAND.zinc600)
        .font("Helvetica")
        .fontSize(BRAND.fontXs)
        .text(item.label, BRAND.margin, this.y + 2, { width: labelW - 6, lineBreak: false });

      this.doc.rect(barX, this.y + 1, barW, barH - 2).fill(BRAND.zinc100);
      if (fillW > 0) {
        this.doc.rect(barX, this.y + 1, fillW, barH - 2).fill(color);
      }

      const displayVal = options?.unit ? `${item.value}${options.unit}` : String(item.value);
      this.doc
        .fillColor(BRAND.zinc600)
        .font("Helvetica-Bold")
        .fontSize(BRAND.fontXs)
        .text(displayVal, barX + barW + 6, this.y + 2, { width: valW, lineBreak: false });

      this.y += barH + gap;
    }

    this.y += 8;
    return this;
  }

  // ── Visual: readiness progress bar ──────────────────────────────────────

  readinessBar(percent: number, label?: string) {
    this.checkPageBreak(32);
    const fillColor =
      percent >= 80 ? BRAND.green : percent >= 60 ? "#b45309" : "#dc2626";

    this.doc.rect(BRAND.margin, this.y, BRAND.contentWidth, 12).fill(BRAND.zinc100);
    const fillW = Math.round((Math.min(percent, 100) / 100) * BRAND.contentWidth);
    if (fillW > 0) {
      this.doc.rect(BRAND.margin, this.y, fillW, 12).fill(fillColor);
    }
    this.y += 14;

    if (label) {
      this.doc
        .fillColor(BRAND.zinc500)
        .font("Helvetica")
        .fontSize(BRAND.fontXs)
        .text(label, BRAND.margin, this.y, { continued: true, lineBreak: false })
        .fillColor(fillColor)
        .font("Helvetica-Bold")
        .text(`   ${percent}%`, { lineBreak: false });
      this.y += 14;
    }

    return this;
  }

  // ── Visual: alert / callout box ──────────────────────────────────────────

  alertBox(
    text: string,
    severity: "critical" | "warning" | "success" | "info" = "info",
  ) {
    const palette = {
      critical: { bg: "#fef2f2", accent: "#dc2626", text: "#991b1b" },
      warning:  { bg: "#fffbeb", accent: "#d97706", text: "#92400e" },
      success:  { bg: "#f0fdf4", accent: BRAND.greenLight, text: BRAND.green },
      info:     { bg: "#eff6ff", accent: "#2563eb",  text: "#1e3a8a" },
    } as const;
    const c = palette[severity];
    const textH = this.doc.heightOfString(text, { width: BRAND.contentWidth - 26 });
    const boxH = Math.max(34, textH + 20);

    this.checkPageBreak(boxH + 10);

    this.doc.rect(BRAND.margin, this.y, BRAND.contentWidth, boxH).fill(c.bg);
    this.doc.rect(BRAND.margin, this.y, 4, boxH).fill(c.accent);
    this.doc
      .fillColor(c.text)
      .font("Helvetica-Bold")
      .fontSize(BRAND.fontBase)
      .text(text, BRAND.margin + 14, this.y + Math.max(10, (boxH - textH) / 2), {
        width: BRAND.contentWidth - 26,
      });

    this.y += boxH + 10;
    return this;
  }

  // ── Visual: supplier profile card ────────────────────────────────────────

  supplierCard(sup: {
    name: string;
    country: string;
    commodity: string;
    status: string;
    risk: string;
    evidence: number;
    plotCount?: number;
    docCount?: number;
  }) {
    const cardH = 72;
    this.checkPageBreak(cardH + 10);

    const readColor =
      sup.evidence >= 80 ? BRAND.green : sup.evidence >= 60 ? "#b45309" : "#dc2626";
    const riskColor =
      sup.risk === "High" ? "#dc2626" : sup.risk === "Medium" ? "#d97706" : BRAND.green;

    this.doc.rect(BRAND.margin, this.y, BRAND.contentWidth, cardH).fill(BRAND.greenFaint);
    this.doc.rect(BRAND.margin, this.y, 4, cardH).fill(readColor);

    // Name + meta (left column)
    this.doc
      .fillColor(BRAND.ink)
      .font("Helvetica-Bold")
      .fontSize(BRAND.fontMd)
      .text(sup.name, BRAND.margin + 14, this.y + 8, { width: 240, lineBreak: false });
    this.doc
      .fillColor(BRAND.zinc500)
      .font("Helvetica")
      .fontSize(BRAND.fontXs)
      .text(`${sup.country}  ·  ${sup.commodity}`, BRAND.margin + 14, this.y + 26, { width: 240, lineBreak: false });
    this.doc
      .fillColor(BRAND.zinc400)
      .font("Helvetica")
      .fontSize(BRAND.fontXs)
      .text("Status: ", BRAND.margin + 14, this.y + 42, { continued: true, lineBreak: false })
      .fillColor(BRAND.zinc600)
      .font("Helvetica-Bold")
      .text(sup.status, { lineBreak: false });
    if (sup.plotCount !== undefined) {
      this.doc
        .fillColor(BRAND.zinc400)
        .font("Helvetica")
        .fontSize(BRAND.fontXs)
        .text(`Plots: ${sup.plotCount}`, BRAND.margin + 14, this.y + 56, { lineBreak: false });
    }

    // Readiness bar (right column)
    const barX = BRAND.margin + 285;
    const barW = BRAND.contentWidth - 295;
    this.doc
      .fillColor(BRAND.zinc400)
      .font("Helvetica")
      .fontSize(BRAND.fontXs)
      .text("EVIDENCE READINESS", barX, this.y + 8, { width: barW, lineBreak: false });
    this.doc.rect(barX, this.y + 22, barW, 7).fill(BRAND.zinc300);
    const fillW = Math.round((sup.evidence / 100) * barW);
    if (fillW > 0) this.doc.rect(barX, this.y + 22, fillW, 7).fill(readColor);
    this.doc
      .fillColor(readColor)
      .font("Helvetica-Bold")
      .fontSize(BRAND.fontLg)
      .text(`${sup.evidence}%`, barX, this.y + 34, { width: 60, lineBreak: false });
    this.doc
      .fillColor(riskColor)
      .font("Helvetica-Bold")
      .fontSize(BRAND.fontXs)
      .text(`RISK: ${(sup.risk ?? "Unknown").toUpperCase()}`, barX + 62, this.y + 42, {
        width: barW - 62,
        lineBreak: false,
      });

    this.y += cardH + 8;
    return this;
  }

  // ── Visual: section-level KPI row (tighter than metricRow) ──────────────

  sectionKpi(metrics: Array<{ label: string; value: string | number; sub?: string; accent?: string }>) {
    this.checkPageBreak(52);
    const colW = BRAND.contentWidth / metrics.length;

    metrics.forEach((m, i) => {
      const x = BRAND.margin + i * colW;
      const accent = m.accent ?? BRAND.green;

      this.doc.rect(x, this.y, colW - 4, 44).fill(BRAND.greenFaint);
      this.doc.rect(x, this.y, colW - 4, 2).fill(accent);

      this.doc
        .fillColor(BRAND.zinc500)
        .font("Helvetica")
        .fontSize(BRAND.fontXs)
        .text(m.label.toUpperCase(), x + 10, this.y + 6, { width: colW - 18, lineBreak: false });
      this.doc
        .fillColor(accent)
        .font("Helvetica-Bold")
        .fontSize(BRAND.fontLg)
        .text(String(m.value), x + 10, this.y + 16, { width: colW - 18, lineBreak: false });
      if (m.sub) {
        this.doc
          .fillColor(BRAND.zinc400)
          .font("Helvetica")
          .fontSize(BRAND.fontXs)
          .text(m.sub, x + 10, this.y + 32, { width: colW - 18, lineBreak: false });
      }
    });

    this.y += 50;
    return this;
  }

  // ── Visual: two-column text layout ──────────────────────────────────────

  twoColumnText(
    leftItems: Array<{ label: string; value: string }>,
    rightItems: Array<{ label: string; value: string }>,
  ) {
    const colW = (BRAND.contentWidth - 20) / 2;
    const itemH = 18;
    const rows = Math.max(leftItems.length, rightItems.length);
    this.checkPageBreak(rows * itemH + 16);

    for (let i = 0; i < rows; i++) {
      const ly = this.y + i * itemH;
      if (leftItems[i]) {
        this.doc
          .fillColor(BRAND.zinc400)
          .font("Helvetica")
          .fontSize(BRAND.fontXs)
          .text(leftItems[i].label + ":", BRAND.margin, ly, { width: 90, lineBreak: false })
          .fillColor(BRAND.zinc800)
          .font("Helvetica-Bold")
          .text(leftItems[i].value, BRAND.margin + 94, ly, { width: colW - 98, lineBreak: false });
      }
      if (rightItems[i]) {
        const rx = BRAND.margin + colW + 20;
        this.doc
          .fillColor(BRAND.zinc400)
          .font("Helvetica")
          .fontSize(BRAND.fontXs)
          .text(rightItems[i].label + ":", rx, ly, { width: 90, lineBreak: false })
          .fillColor(BRAND.zinc800)
          .font("Helvetica-Bold")
          .text(rightItems[i].value, rx + 94, ly, { width: colW - 98, lineBreak: false });
      }
    }

    this.y += rows * itemH + 16;
    return this;
  }

  // ─── Section banner (full-width, numbered) ────────────────────────────────

  /**
   * Large section header band — replaces sectionHeading() for top-level sections.
   * num: '01', '02', ... title: section name, subtitle: optional descriptor.
   */
  sectionBanner(num: string, title: string, subtitle?: string) {
    const bannerH = subtitle ? 80 : 62;
    // Require banner + at least 200pt of content on the same page — prevents orphaned headers
    this.checkPageBreak(bannerH + 200);

    // Full-width dark green band
    this.doc.rect(0, this.y, BRAND.pageWidth, bannerH).fill(BRAND.green);

    // Ghost section number (inside band)
    this.doc
      .fillColor("rgba(255,255,255,0.08)")
      .font("Helvetica-Bold")
      .fontSize(62)
      .text(num, BRAND.pageWidth - 112, this.y + 2, {
        lineBreak: false,
        width: 100,
        align: "right",
      });

    // "SECTION N" micro-label
    this.doc
      .fillColor(BRAND.greenMid)
      .font("Helvetica-Bold")
      .fontSize(BRAND.fontXs)
      .text(`SECTION ${num}`, BRAND.margin, this.y + 8, { lineBreak: false });

    // Section title
    this.doc
      .fillColor(BRAND.white)
      .font("Helvetica-Bold")
      .fontSize(19)
      .text(title, BRAND.margin, this.y + 20, { width: BRAND.contentWidth - 110, lineBreak: false });

    if (subtitle) {
      this.doc
        .fillColor("rgba(255,255,255,0.62)")
        .font("Helvetica")
        .fontSize(BRAND.fontXs)
        .text(subtitle, BRAND.margin, this.y + 42, { width: BRAND.contentWidth - 110, lineBreak: false });
    }

    this.y += bannerH + 10;
    return this;
  }

  // ─── Table of contents page ───────────────────────────────────────────────

  addTocPage(sections: Array<{ num: string; title: string; description?: string }>) {
    this.addPage(true); // no standard header

    // Large decorative circle (background element, top-right)
    this.doc
      .circle(BRAND.pageWidth - 10, 105, 128)
      .fill(BRAND.greenFaint);

    // Smaller accent circle
    this.doc
      .circle(BRAND.margin + 150, 90, 10)
      .fill(BRAND.greenMid);

    // "TABLE OF"
    this.doc
      .fillColor(BRAND.zinc400)
      .font("Helvetica")
      .fontSize(BRAND.fontMd)
      .text("TABLE OF", BRAND.margin, 52, { lineBreak: false });

    // "CONTENTS"
    this.doc
      .fillColor(BRAND.ink)
      .font("Helvetica-Bold")
      .fontSize(30)
      .text("CONTENTS", BRAND.margin, 70, { lineBreak: false });

    // Green accent line
    this.doc.rect(BRAND.margin, 106, 52, 3).fill(BRAND.green);

    let tocY = 118;

    for (const entry of sections) {
      if (tocY > BRAND.pageHeight - 160) break;

      // Section number (colored)
      this.doc
        .fillColor(BRAND.greenLight)
        .font("Helvetica-Bold")
        .fontSize(BRAND.fontSm)
        .text(entry.num, BRAND.margin, tocY, { lineBreak: false, width: 28 });

      // Title
      this.doc
        .fillColor(BRAND.ink)
        .font("Helvetica-Bold")
        .fontSize(BRAND.fontSm)
        .text(entry.title, BRAND.margin + 32, tocY, {
          width: BRAND.contentWidth - 60,
          lineBreak: false,
        });

      if (entry.description) {
        this.doc
          .fillColor(BRAND.zinc400)
          .font("Helvetica")
          .fontSize(BRAND.fontXs)
          .text(entry.description, BRAND.margin + 32, tocY + 12, {
            width: BRAND.contentWidth - 60,
            lineBreak: false,
          });
        // Hairline separator
        this.doc
          .rect(BRAND.margin + 32, tocY + 22, BRAND.contentWidth - 32, 0.5)
          .fill(BRAND.zinc200);
        tocY += 30;
      } else {
        // Hairline separator
        this.doc
          .rect(BRAND.margin + 32, tocY + 12, BRAND.contentWidth - 32, 0.5)
          .fill(BRAND.zinc200);
        tocY += 20;
      }
    }

    // ── Bottom "Prepared by" accent block ────────────────────────────────
    const bBlockY = BRAND.pageHeight - 110;
    this.doc.rect(0, bBlockY, BRAND.pageWidth, 110).fill(BRAND.green);

    // Ghost workspace name
    this.doc
      .fillColor("rgba(255,255,255,0.06)")
      .font("Helvetica-Bold")
      .fontSize(52)
      .text(this.meta.workspaceName.toUpperCase(), BRAND.margin, bBlockY + 8, {
        width: BRAND.contentWidth,
        lineBreak: false,
      });

    this.doc
      .fillColor("rgba(255,255,255,0.55)")
      .font("Helvetica-Bold")
      .fontSize(BRAND.fontXs)
      .text("PREPARED BY", BRAND.margin, bBlockY + 24, { lineBreak: false });

    this.doc
      .fillColor(BRAND.white)
      .font("Helvetica-Bold")
      .fontSize(BRAND.fontMd)
      .text("Terravyr Platform", BRAND.margin, bBlockY + 36, { lineBreak: false });

    this.doc
      .fillColor("rgba(255,255,255,0.50)")
      .font("Helvetica")
      .fontSize(BRAND.fontXs)
      .text("Evidence Infrastructure for Regenerative Trade  ·  terravyr.com", BRAND.margin, bBlockY + 54, {
        lineBreak: false,
      });

    // Right side: document ref + classification
    this.doc
      .fillColor("rgba(255,255,255,0.45)")
      .font("Helvetica")
      .fontSize(BRAND.fontXs)
      .text(`Ref: ${this.meta.docRef}`, BRAND.margin, bBlockY + 72, {
        width: BRAND.contentWidth,
        align: "right",
        lineBreak: false,
      });

    this.doc
      .fillColor("rgba(255,255,255,0.38)")
      .font("Helvetica")
      .fontSize(BRAND.fontXs)
      .text(
        `Classification: ${this.meta.classification ?? "Confidential"}  ·  Generated: ${this.meta.generatedAt.toISOString().slice(0, 10)}`,
        BRAND.margin,
        bBlockY + 86,
        { width: BRAND.contentWidth, align: "right", lineBreak: false },
      );

    // NOTE: do NOT call drawPageFooter() here — checkPageBreak on the next
    // section call will draw it when it triggers a page transition.
    this.y = tocY + 10;
    return this;
  }

  // ─── Private: draw one donut/pie segment ─────────────────────────────────

  private _drawDonutSeg(
    cx: number,
    cy: number,
    outerR: number,
    innerR: number,
    startAngle: number,
    endAngle: number,
    color: string,
  ) {
    const osx = cx + Math.cos(startAngle) * outerR;
    const osy = cy + Math.sin(startAngle) * outerR;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this.doc as unknown as any;
    this.doc.save();
    d.moveTo(osx, osy)
      .arc(cx, cy, outerR, startAngle, endAngle, false)
      .arc(cx, cy, innerR, endAngle, startAngle, true)
      .closePath()
      .fill(color);
    this.doc.restore();
  }

  // ─── Donut chart ──────────────────────────────────────────────────────────

  /**
   * Draws a donut/pie chart using real arc paths.
   * legendSide: 'right' places legend to the right of the donut;
   *             'bottom' places legend below (default for few segments).
   */
  donutChart(
    segments: Array<{ label: string; value: number; color: string }>,
    options?: {
      title?: string;
      centerLabel?: string;
      centerValue?: string;
      size?: number;
      legendSide?: "bottom" | "right";
    },
  ) {
    if (segments.length === 0) return this;
    const size = options?.size ?? 130;
    const r = size / 2;
    const innerR = r * 0.6;
    const legendSide = options?.legendSide ?? "right";
    const titleH = options?.title ? 20 : 0;
    const needed =
      titleH + (legendSide === "right" ? size + 16 : size + segments.length * 16 + 32);
    this.checkPageBreak(needed);

    if (options?.title) {
      this.doc
        .fillColor(BRAND.zinc500)
        .font("Helvetica-Bold")
        .fontSize(BRAND.fontXs)
        .text(options.title.toUpperCase(), BRAND.margin, this.y, {
          width: BRAND.contentWidth,
        });
      this.y += titleH;
    }

    const chartTop = this.y;
    const cx =
      legendSide === "right"
        ? BRAND.margin + r
        : BRAND.margin + BRAND.contentWidth / 2;
    const cy = this.y + r;
    const total = segments.reduce((s, seg) => s + seg.value, 0);

    if (total > 0) {
      let angle = -Math.PI / 2;
      for (const seg of segments) {
        const sweep = (seg.value / total) * 2 * Math.PI;
        if (sweep < 0.01) continue;
        if (sweep >= 2 * Math.PI - 0.02) {
          // Full circle — draw as two circles
          this.doc.circle(cx, cy, r).fill(seg.color);
        } else {
          this._drawDonutSeg(cx, cy, r, innerR, angle, angle + sweep, seg.color);
        }
        angle += sweep;
      }
    } else {
      this.doc.circle(cx, cy, r).fill(BRAND.zinc300);
    }

    // White center hole
    this.doc.circle(cx, cy, innerR - 1).fill(BRAND.white);

    // Center value text
    if (options?.centerValue) {
      const fs = options.centerValue.length > 5 ? 13 : 18;
      this.doc
        .fillColor(BRAND.green)
        .font("Helvetica-Bold")
        .fontSize(fs)
        .text(options.centerValue, cx - innerR + 2, cy - fs * 0.75, {
          width: (innerR - 2) * 2,
          align: "center",
          lineBreak: false,
        });
    }
    if (options?.centerLabel) {
      this.doc
        .fillColor(BRAND.zinc400)
        .font("Helvetica")
        .fontSize(BRAND.fontXs)
        .text(options.centerLabel, cx - innerR + 2, cy + (options.centerValue ? 9 : -4), {
          width: (innerR - 2) * 2,
          align: "center",
          lineBreak: false,
        });
    }

    // Legend
    if (legendSide === "right") {
      const legX = BRAND.margin + size + 24;
      const legW = BRAND.contentWidth - size - 24;
      const legStart = chartTop + Math.max(0, (size - segments.length * 22) / 2);

      segments.forEach((seg, i) => {
        const ly = legStart + i * 22;
        const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
        this.doc.rect(legX, ly + 3, 10, 10).fill(seg.color);
        this.doc
          .fillColor(BRAND.zinc600)
          .font("Helvetica")
          .fontSize(BRAND.fontSm)
          .text(seg.label, legX + 15, ly, {
            width: legW - 52,
            lineBreak: false,
          });
        this.doc
          .fillColor(BRAND.zinc800)
          .font("Helvetica-Bold")
          .fontSize(BRAND.fontMd)
          .text(`${pct}%`, legX + legW - 42, ly - 2, {
            width: 42,
            align: "right",
            lineBreak: false,
          });
        if (total > 0 && seg.value > 0) {
          this.doc
            .fillColor(BRAND.zinc400)
            .font("Helvetica")
            .fontSize(BRAND.fontXs)
            .text(`(${seg.value})`, legX + legW - 42, ly + 10, {
              width: 42,
              align: "right",
              lineBreak: false,
            });
        }
      });

      this.y = Math.max(chartTop + size, legStart + segments.length * 22) + 18;
    } else {
      const legY = chartTop + size + 12;
      let lX = BRAND.margin;
      let lRow = 0;
      segments.forEach((seg) => {
        const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
        const txt = `${seg.label}: ${pct}%`;
        const segW = Math.min(
          this.doc.widthOfString(txt) + 18,
          140,
        );
        if (lX + segW > BRAND.margin + BRAND.contentWidth - 4) {
          lX = BRAND.margin;
          lRow++;
        }
        const rowY = legY + lRow * 14;
        this.doc.rect(lX, rowY + 3, 8, 8).fill(seg.color);
        this.doc
          .fillColor(BRAND.zinc600)
          .font("Helvetica")
          .fontSize(BRAND.fontXs)
          .text(txt, lX + 12, rowY, { lineBreak: false });
        lX += segW + 4;
      });
      this.y = legY + (lRow + 1) * 14 + 12;
    }

    return this;
  }

  // ─── Vertical bar chart ───────────────────────────────────────────────────

  /**
   * Draws a vertical bar chart. Bars are centered, values shown on top, labels below.
   */
  verticalBarChart(
    data: Array<{ label: string; value: number; color?: string }>,
    options?: { title?: string; maxValue?: number; height?: number; showValues?: boolean },
  ) {
    if (data.length === 0) return this;
    const chartH = options?.height ?? 90;
    const labelH = 28;
    const titleH = options?.title ? 20 : 0;
    this.checkPageBreak(titleH + chartH + labelH + 8);

    if (options?.title) {
      this.doc
        .fillColor(BRAND.zinc500)
        .font("Helvetica-Bold")
        .fontSize(BRAND.fontXs)
        .text(options.title.toUpperCase(), BRAND.margin, this.y, {
          width: BRAND.contentWidth,
        });
      this.y += titleH;
    }

    const n = data.length;
    const maxV = options?.maxValue ?? Math.max(...data.map((d) => d.value), 1);
    const gap = 10;
    const barW = Math.min(58, Math.floor((BRAND.contentWidth - gap * (n + 1)) / n));
    const totalBarsW = barW * n + gap * (n - 1);
    const startX = BRAND.margin + (BRAND.contentWidth - totalBarsW) / 2;
    const baseY = this.y + chartH;

    // Grid lines (3 horizontal)
    for (let g = 1; g <= 3; g++) {
      const gridY = this.y + chartH - (chartH * g) / 3;
      this.doc.rect(BRAND.margin, gridY, BRAND.contentWidth, 0.5).fill(BRAND.zinc200);
    }

    // Bars + labels
    data.forEach((item, i) => {
      const bx = startX + i * (barW + gap);
      const fillH =
        maxV > 0 ? Math.max(Math.round((item.value / maxV) * chartH), item.value > 0 ? 2 : 0) : 0;
      const by = baseY - fillH;
      const color = item.color ?? BRAND.green;

      if (fillH > 0) {
        this.doc.rect(bx, by, barW, fillH).fill(color);
      } else {
        this.doc.rect(bx, baseY - 2, barW, 2).fill(BRAND.zinc200);
      }

      // Value on top
      if (options?.showValues !== false && item.value > 0) {
        this.doc
          .fillColor(BRAND.zinc600)
          .font("Helvetica-Bold")
          .fontSize(BRAND.fontXs)
          .text(String(item.value), bx - 2, by - 14, {
            width: barW + 4,
            align: "center",
            lineBreak: false,
          });
      }

      // Label below
      const lbl = item.label.length > 11 ? item.label.slice(0, 10) + "…" : item.label;
      this.doc
        .fillColor(BRAND.zinc500)
        .font("Helvetica")
        .fontSize(6.5)
        .text(lbl, bx - 2, baseY + 5, {
          width: barW + 4,
          align: "center",
        });
    });

    // Axis line
    this.doc.rect(BRAND.margin, baseY, BRAND.contentWidth, 1).fill(BRAND.zinc300);

    this.y = baseY + labelH + 6;
    return this;
  }

  // ─── Numbered finding / recommendation ───────────────────────────────────

  /**
   * A premium card for numbered findings or recommendations.
   * Shows a large two-digit number + title + body paragraph.
   */
  numberedFinding(
    num: number,
    title: string,
    body: string,
    severity: "critical" | "warning" | "success" | "info" = "info",
  ) {
    const numStr = String(num).padStart(2, "0");
    const bodyH = this.doc.heightOfString(body, {
      width: BRAND.contentWidth - 80,
    });
    const cardH = Math.max(68, bodyH + 38);
    this.checkPageBreak(cardH + 10);

    const palette = {
      critical: { bg: "#fef2f2", accent: "#dc2626", num: "#dc2626" },
      warning:  { bg: "#fffbeb", accent: "#d97706",   num: "#d97706" },
      success:  { bg: "#f0fdf4", accent: BRAND.greenLight, num: BRAND.green },
      info:     { bg: "#eff6ff", accent: "#2563eb",   num: "#2563eb" },
    } as const;
    const c = palette[severity];

    this.doc.rect(BRAND.margin, this.y, BRAND.contentWidth, cardH).fill(c.bg);
    this.doc.rect(BRAND.margin, this.y, 4, cardH).fill(c.accent);

    this.doc
      .fillColor(c.num)
      .font("Helvetica-Bold")
      .fontSize(26)
      .text(numStr, BRAND.margin + 14, this.y + 10, { lineBreak: false, width: 44 });

    this.doc
      .fillColor(BRAND.ink)
      .font("Helvetica-Bold")
      .fontSize(BRAND.fontBase)
      .text(title, BRAND.margin + 62, this.y + 12, {
        width: BRAND.contentWidth - 72,
        lineBreak: false,
      });

    this.doc
      .fillColor(BRAND.zinc600)
      .font("Helvetica")
      .fontSize(BRAND.fontSm)
      .text(body, BRAND.margin + 62, this.y + 28, {
        width: BRAND.contentWidth - 72,
      });

    this.y += cardH + 10;
    return this;
  }

  // ─── Spacer and rule ───────────────────────────────────────────────────────

  spacer(pts = 16) {
    // Don't add whitespace when near the footer zone — prevents near-empty pages
    if (this.y + pts < BRAND.pageHeight - 80) this.y += pts;
    return this;
  }

  rule(color = BRAND.zinc300) {
    this.checkPageBreak(12);
    this.doc.rect(BRAND.margin, this.y, BRAND.contentWidth, 0.5).fill(color);
    this.y += 12;
    return this;
  }

  label(text: string, value: string) {
    this.checkPageBreak(20);
    this.doc
      .fillColor(BRAND.zinc400)
      .font("Helvetica")
      .fontSize(BRAND.fontXs)
      .text(text.toUpperCase() + ":", BRAND.margin, this.y, { continued: true, width: 140 })
      .fillColor(BRAND.zinc800)
      .font("Helvetica-Bold")
      .fontSize(BRAND.fontXs)
      .text(" " + value, { width: BRAND.contentWidth - 140 });
    this.y += 16;
    return this;
  }

  // ── Page break check ──────────────────────────────────────────────────────

  checkPageBreak(needed = 40) {
    const footerBuffer = 52;
    if (this.y + needed > BRAND.pageHeight - footerBuffer) {
      this.drawPageFooter();
      this.addPage();
    }
  }

  // ── Render to buffer ──────────────────────────────────────────────────────

  async build(): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      this.doc.on("end", () => resolve(Buffer.concat(this.chunks)));
      this.doc.on("error", reject);

      // Ensure the last page has a footer before closing
      try { this.drawPageFooter(); } catch { /* ignore if already at end */ }
      this.doc.end();
    });
  }

  // ─── Watermark — added to all subsequent pages ────────────────────────────

  /**
   * Call immediately after constructor to stamp all pages with a diagonal text mark.
   * text: "DRAFT" | "CONFIDENTIAL" | "APPROVED" | "VOID"
   */
  addWatermark(text: "DRAFT" | "CONFIDENTIAL" | "APPROVED" | "VOID"): this {
    const colors = {
      DRAFT: "#94a3b8",
      CONFIDENTIAL: "#dc2626",
      APPROVED: "#16a34a",
      VOID: "#dc2626",
    } as const;

    this.doc.on("pageAdded", () => {
      this.doc.save()
        .rotate(45, { origin: [BRAND.pageWidth / 2, BRAND.pageHeight / 2] })
        .font("Helvetica-Bold")
        .fontSize(72)
        .fillColor(colors[text])
        .fillOpacity(0.06)
        .text(text, 60, BRAND.pageHeight / 2 - 36, { width: BRAND.pageWidth - 120, align: "center", lineBreak: false })
        .fillOpacity(1)
        .restore();
    });

    return this;
  }

  // ─── Progress ring (SVG arc path) ─────────────────────────────────────────

  /**
   * Draws a circular progress ring centered at (cx, cy).
   * value: 0-100
   */
  progressRing(
    cx: number,
    cy: number,
    value: number,
    options?: { radius?: number; label?: string; color?: string },
  ) {
    const radius = options?.radius ?? 38;
    const color = options?.color ?? (value >= 80 ? BRAND.green : value >= 60 ? "#d97706" : "#dc2626");
    const strokeWidth = 9;
    const needed = radius * 2 + (options?.label ? 20 : 0) + 16;
    this.checkPageBreak(needed);

    // Background ring (grey)
    this.doc.save()
      .circle(cx, cy, radius)
      .lineWidth(strokeWidth)
      .strokeColor(BRAND.zinc200)
      .stroke()
      .restore();

    // Progress arc (0 to value/100 of full circle)
    if (value > 0) {
      const clamp = Math.min(Math.max(value, 0), 100);
      const startAngle = -Math.PI / 2;                        // 12 o'clock
      const endAngle = startAngle + (2 * Math.PI * clamp / 100);

      // Approximate arc with PDFKit path
      const osx = cx + Math.cos(startAngle) * radius;
      const osy = cy + Math.sin(startAngle) * radius;
      const oex = cx + Math.cos(endAngle) * radius;
      const oey = cy + Math.sin(endAngle) * radius;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const d = this.doc as unknown as any;
      this.doc.save();
      d.moveTo(osx, osy)
        .arcTo(oex, oey, cx, cy, radius)
        .lineWidth(strokeWidth)
        .strokeColor(color)
        .stroke();
      this.doc.restore();

      // Simpler fallback: draw arcs as multiple short line segments
      this.doc.save();
      const steps = Math.max(30, Math.floor(clamp * 2));
      const step = (endAngle - startAngle) / steps;
      let prevX = cx + Math.cos(startAngle) * radius;
      let prevY = cy + Math.sin(startAngle) * radius;
      for (let i = 1; i <= steps; i++) {
        const angle = startAngle + i * step;
        const nx = cx + Math.cos(angle) * radius;
        const ny = cy + Math.sin(angle) * radius;
        this.doc.moveTo(prevX, prevY).lineTo(nx, ny).lineWidth(strokeWidth + 1).strokeColor(color).stroke();
        prevX = nx;
        prevY = ny;
      }
      this.doc.restore();
    }

    // White fill center
    this.doc.circle(cx, cy, radius - strokeWidth / 2 - 1).fill(BRAND.white);

    // Center value text
    const fs = value >= 100 ? 14 : 18;
    this.doc
      .fillColor(color)
      .font("Helvetica-Bold")
      .fontSize(fs)
      .text(`${Math.round(value)}%`, cx - 22, cy - fs * 0.6, {
        width: 44,
        align: "center",
        lineBreak: false,
      });

    // Label below ring
    if (options?.label) {
      this.doc
        .fillColor(BRAND.zinc400)
        .font("Helvetica")
        .fontSize(BRAND.fontXs)
        .text(options.label, cx - 40, cy + radius + 6, {
          width: 80,
          align: "center",
          lineBreak: false,
        });
    }

    return this;
  }

  // ─── Risk heatmap table ───────────────────────────────────────────────────

  /**
   * Table with color-coded risk cells. Pass risk level in cell for background coloring.
   */
  riskHeatmapTable(
    headers: string[],
    rows: Array<Array<{ value: string; risk?: "critical" | "high" | "medium" | "low" | "none" }>>,
    options?: { colWidths?: number[]; title?: string },
  ) {
    const colWidths = options?.colWidths ?? headers.map(() => BRAND.contentWidth / headers.length);
    const rowHeight = 20;
    const headerHeight = 24;
    const needed = headerHeight + Math.min(rows.length, 5) * rowHeight + (options?.title ? 22 : 0) + 10;
    this.checkPageBreak(needed);

    if (options?.title) {
      this.doc
        .fillColor(BRAND.zinc500)
        .font("Helvetica-Bold")
        .fontSize(BRAND.fontXs)
        .text(options.title.toUpperCase(), BRAND.margin, this.y, { width: BRAND.contentWidth });
      this.y += 18;
    }

    const RISK_COLORS = {
      critical: { bg: "#fee2e2", text: "#dc2626", border: "#fca5a5" },
      high:     { bg: "#fff7ed", text: "#ea580c", border: "#fdba74" },
      medium:   { bg: "#fefce8", text: "#ca8a04", border: "#fde047" },
      low:      { bg: "#f0fdf4", text: "#16a34a", border: "#86efac" },
      none:     { bg: BRAND.white,  text: BRAND.zinc800,  border: "transparent" },
    } as const;

    // Header
    this.doc.rect(BRAND.margin, this.y, BRAND.contentWidth, headerHeight).fill(BRAND.green);
    let cx2 = BRAND.margin;
    headers.forEach((h, i) => {
      this.doc.fillColor(BRAND.white).font("Helvetica-Bold").fontSize(BRAND.fontXs)
        .text(h.toUpperCase(), cx2 + 6, this.y + 8, { width: colWidths[i] - 10, lineBreak: false });
      cx2 += colWidths[i];
    });
    this.y += headerHeight;

    // Rows
    rows.forEach((row, ri) => {
      this.checkPageBreak(rowHeight + 4);
      const rowBg = ri % 2 === 0 ? BRAND.white : BRAND.zinc100;
      this.doc.rect(BRAND.margin, this.y, BRAND.contentWidth, rowHeight).fill(rowBg);

      let cx3 = BRAND.margin;
      row.forEach((cell, ci) => {
        const { bg, text } = RISK_COLORS[cell.risk ?? "none"];
        if (cell.risk && cell.risk !== "none") {
          this.doc.rect(cx3 + 2, this.y + 2, colWidths[ci] - 4, rowHeight - 4).fill(bg);
        }
        this.doc.fillColor(text).font("Helvetica").fontSize(BRAND.fontXs)
          .text(cell.value, cx3 + 6, this.y + 6, { width: colWidths[ci] - 10, lineBreak: false });
        cx3 += colWidths[ci];
      });

      this.doc.rect(BRAND.margin, this.y + rowHeight - 0.5, BRAND.contentWidth, 0.5).fill(BRAND.zinc200);
      this.y += rowHeight;
    });

    this.doc.rect(BRAND.margin, this.y, BRAND.contentWidth, 1).fill(BRAND.green);
    this.y += 16;
    return this;
  }

  // ─── Digital signature block ──────────────────────────────────────────────

  /**
   * Premium digital signature block for board/enterprise reports.
   * Shows signatory name, role, timestamp, and verification URL.
   */
  digitalSignatureBlock(params: {
    verificationHash: string;
    signatoryName?: string;
    signatoryRole?: string;
    organizationName?: string;
  }) {
    const blockH = 110;
    this.checkPageBreak(blockH + 16);

    const { verificationHash: vHash, signatoryName, signatoryRole, organizationName } = params;
    const verificationUrl = `https://terravyr.com/verify/${vHash}`;

    // Outer border
    this.doc.rect(BRAND.margin, this.y, BRAND.contentWidth, blockH).fill(BRAND.greenFaint);
    this.doc.rect(BRAND.margin, this.y, BRAND.contentWidth, blockH).lineWidth(1).strokeColor(BRAND.zinc200).stroke();
    this.doc.rect(BRAND.margin, this.y, 4, blockH).fill(BRAND.green);

    // Header label
    this.doc
      .fillColor(BRAND.green)
      .font("Helvetica-Bold")
      .fontSize(BRAND.fontXs)
      .text("DIGITAL SIGNATURE & DOCUMENT CERTIFICATION", BRAND.margin + 14, this.y + 10, {
        width: BRAND.contentWidth - 20,
        lineBreak: false,
      });

    // Divider
    this.doc.rect(BRAND.margin + 14, this.y + 22, BRAND.contentWidth - 28, 0.5).fill(BRAND.zinc200);

    // Left column: signatory info
    const leftX = BRAND.margin + 14;
    const rightX = BRAND.margin + BRAND.contentWidth / 2 + 8;
    const infoY = this.y + 28;

    if (signatoryName) {
      this.doc.fillColor(BRAND.zinc400).font("Helvetica").fontSize(BRAND.fontXs)
        .text("SIGNED BY", leftX, infoY, { lineBreak: false });
      this.doc.fillColor(BRAND.ink).font("Helvetica-Bold").fontSize(BRAND.fontSm)
        .text(signatoryName, leftX, infoY + 10, { lineBreak: false });
    }
    if (signatoryRole) {
      this.doc.fillColor(BRAND.zinc500).font("Helvetica").fontSize(BRAND.fontXs)
        .text(signatoryRole, leftX, infoY + 22, { lineBreak: false });
    }
    if (organizationName) {
      this.doc.fillColor(BRAND.zinc400).font("Helvetica").fontSize(BRAND.fontXs)
        .text(organizationName, leftX, infoY + 34, { lineBreak: false });
    }

    // Date signed
    this.doc.fillColor(BRAND.zinc400).font("Helvetica").fontSize(BRAND.fontXs)
      .text("DATE SIGNED", leftX, infoY + 50, { lineBreak: false });
    this.doc.fillColor(BRAND.ink).font("Helvetica-Bold").fontSize(BRAND.fontXs)
      .text(this.meta.generatedAt.toISOString().slice(0, 10), leftX, infoY + 60, { lineBreak: false });

    // Right column: verification info
    this.doc.fillColor(BRAND.zinc400).font("Helvetica").fontSize(BRAND.fontXs)
      .text("DOCUMENT HASH (SHA-256)", rightX, infoY, { lineBreak: false });
    this.doc.fillColor(BRAND.green).font("Helvetica-Bold").fontSize(BRAND.fontXs)
      .text(vHash, rightX, infoY + 10, { width: BRAND.contentWidth / 2 - 20, lineBreak: false });

    this.doc.fillColor(BRAND.zinc400).font("Helvetica").fontSize(BRAND.fontXs)
      .text("VERIFICATION URL", rightX, infoY + 28, { lineBreak: false });
    this.doc.fillColor(BRAND.greenLight).font("Helvetica").fontSize(BRAND.fontXs)
      .text(verificationUrl, rightX, infoY + 38, { width: BRAND.contentWidth / 2 - 20, lineBreak: false });

    // Certification statement
    this.doc.fillColor(BRAND.zinc500).font("Helvetica").fontSize(BRAND.fontXs)
      .text(
        "This document was generated by the Terravyr platform and its contents were accurate at the time of generation. " +
        "Verify authenticity at the URL above.",
        BRAND.margin + 14,
        this.y + blockH - 24,
        { width: BRAND.contentWidth - 28, lineBreak: false },
      );

    this.y += blockH + 12;
    return this;
  }

  // ─── AI executive summary section ────────────────────────────────────────

  /**
   * Renders an AI-generated executive summary section with pull-quote styling.
   * Pass pre-generated narrative text (from lib/ai-dds.ts generateExecutiveSummary()).
   */
  addAIExecutiveSummary(params: {
    overview: string;
    keyFindings: string[];
    recommendedActions: string[];
    metrics: Array<{ label: string; value: string }>;
  }) {
    this.sectionBanner("00", "Executive Summary", "AI-Generated Compliance Narrative");

    // Overview paragraph with green accent bar
    this.checkPageBreak(60);
    this.doc.rect(BRAND.margin, this.y, 4, Math.max(
      40,
      this.doc.heightOfString(params.overview, { width: BRAND.contentWidth - 12 }) + 10
    )).fill(BRAND.green);

    this.doc
      .fillColor(BRAND.zinc600)
      .font("Helvetica")
      .fontSize(BRAND.fontBase)
      .text(params.overview, BRAND.margin + 12, this.y + 4, {
        width: BRAND.contentWidth - 12,
        lineGap: 3,
      });
    this.y += this.doc.heightOfString(params.overview, { width: BRAND.contentWidth - 12 }) + 20;

    // Metrics grid (2 per row)
    if (params.metrics.length > 0) {
      this.checkPageBreak(56);
      const colW = BRAND.contentWidth / Math.min(params.metrics.length, 4);
      params.metrics.forEach((m, i) => {
        const mx = BRAND.margin + (i % 4) * colW;
        if (i % 4 === 0 && i > 0) this.y += 52;
        this.doc.rect(mx, this.y, colW - 6, 44).fill(BRAND.greenFaint);
        this.doc.rect(mx, this.y, colW - 6, 2).fill(BRAND.green);
        this.doc.fillColor(BRAND.zinc400).font("Helvetica").fontSize(BRAND.fontXs)
          .text(m.label.toUpperCase(), mx + 8, this.y + 6, { width: colW - 18, lineBreak: false });
        this.doc.fillColor(BRAND.green).font("Helvetica-Bold").fontSize(BRAND.fontLg)
          .text(m.value, mx + 8, this.y + 16, { width: colW - 18, lineBreak: false });
      });
      this.y += 52 + 16;
    }

    // Key findings
    if (params.keyFindings.length > 0) {
      this.checkPageBreak(36);
      this.doc.fillColor(BRAND.ink).font("Helvetica-Bold").fontSize(BRAND.fontBase)
        .text("Key Findings", BRAND.margin, this.y);
      this.y += 18;

      params.keyFindings.forEach((finding, i) => {
        const fH = this.doc.heightOfString(finding, { width: BRAND.contentWidth - 24 });
        this.checkPageBreak(fH + 14);
        this.doc.rect(BRAND.margin, this.y + 3, 8, 8).fill(i === 0 ? "#dc2626" : i === 1 ? "#d97706" : BRAND.zinc400);
        this.doc.fillColor(BRAND.zinc600).font("Helvetica").fontSize(BRAND.fontSm)
          .text(finding, BRAND.margin + 16, this.y, { width: BRAND.contentWidth - 24 });
        this.y += fH + 10;
      });
    }

    // Recommended actions
    if (params.recommendedActions.length > 0) {
      this.spacer(8);
      this.checkPageBreak(36);
      this.doc.fillColor(BRAND.ink).font("Helvetica-Bold").fontSize(BRAND.fontBase)
        .text("Recommended Actions", BRAND.margin, this.y);
      this.y += 18;

      params.recommendedActions.forEach((action, i) => {
        const numStr = String(i + 1).padStart(2, "0");
        const aH = this.doc.heightOfString(action, { width: BRAND.contentWidth - 50 });
        this.checkPageBreak(aH + 14);
        this.doc.fillColor(BRAND.green).font("Helvetica-Bold").fontSize(16)
          .text(numStr, BRAND.margin, this.y - 2, { lineBreak: false, width: 32 });
        this.doc.fillColor(BRAND.zinc600).font("Helvetica").fontSize(BRAND.fontSm)
          .text(action, BRAND.margin + 38, this.y, { width: BRAND.contentWidth - 50 });
        this.y += aH + 10;
      });
    }

    return this;
  }
}

// ─── XLSX helper ─────────────────────────────────────────────────────────────

export function pdfFilename(label: string, date = new Date()) {
  const stamp = date.toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
  return `terravyr-${label}-${stamp}.pdf`;
}

export function pdfResponse(filename: string, buffer: Buffer) {
  return new Response(buffer as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
// formatDate, formatDateTime, confidenceLabel are re-exported from lib/labels.ts
