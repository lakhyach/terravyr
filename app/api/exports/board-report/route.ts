/**
 * Board Report PDF Export
 * Generates a board-ready compliance summary PDF — compressed, executive-focused.
 * Referenced in DASHBOARD_EVOLUTION_PLAN.md §2.5 and PRIORITIZED_IMPLEMENTATION_PLAN.md #4.9
 */

import { NextRequest } from "next/server";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { assertEntitlement, EntitlementError } from "@/lib/entitlements";
import { InfrastructureError } from "@/lib/env";
import { entitlementJson, infrastructureJson } from "@/lib/http";
import {
  TerravyrPDF,
  docRef,
  pdfFilename,
  pdfResponse,
  verificationHash,
} from "@/lib/report-pdf";
import { requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";

export const runtime = "nodejs";
export const maxDuration = 60;

async function sha256(data: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

export async function POST(_request: NextRequest) {
  try {
    const user = await requireUser();
    await assertEntitlement(user.workspaceId, "export");

    const data = await getWorkspaceData(user.workspaceId);
    const now = new Date();
    const reportId = crypto.randomUUID();
    const ref = docRef("BOARD", user.workspaceId);
    const title = "Board Compliance Report";
    const eudrDeadline = new Date("2026-12-30T00:00:00Z");
    const daysToDeadline = Math.max(0, Math.ceil((eudrDeadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));

    const readiness = data.metrics.evidenceAverage ?? 0;
    const highRiskCount = data.suppliers.filter(s => s.risk === "High").length;
    const healthGrade = readiness >= 90 ? "A" : readiness >= 75 ? "B" : readiness >= 60 ? "C" : readiness >= 40 ? "D" : "F";
    const complianceStatus =
      readiness >= 80 ? "Substantially Compliant"
      : readiness >= 60 ? "Partially Compliant"
      : "Non-Compliant";

    const checksum = await sha256(JSON.stringify({ workspaceId: user.workspaceId, ref, readiness }));

    const pdf = new TerravyrPDF({
      title,
      subtitle: `EUDR Compliance Status — ${now.toISOString().slice(0, 7)}`,
      workspaceName: user.workspaceName,
      preparedFor: "Board of Directors",
      classification: "BOARD CONFIDENTIAL",
      docRef: ref,
      generatedAt: now,
      kpi: {
        readiness,
        suppliers: data.metrics.supplierCount,
        highRiskPlots: data.plots.filter(p => p.deforestationRisk === "High").length,
        complianceStatus,
      },
    });

    pdf.addWatermark("CONFIDENTIAL");
    pdf.addCoverPage();
    pdf.addTocPage([
      { num: "01", title: "Executive Summary", description: "Compliance status, headline metrics, and EUDR deadline overview" },
      { num: "02", title: "Compliance Scorecard", description: "Evidence readiness, risk breakdown, supplier compliance matrix" },
      { num: "03", title: "Supply Base Health", description: "Country and commodity corridor performance" },
      { num: "04", title: "Risk Assessment", description: "High-risk suppliers and deforestation alerts" },
      { num: "05", title: "Recommended Actions", description: "Prioritised actions to achieve EUDR readiness" },
    ]);

    // ── Section 01: Executive Summary ──────────────────────────────────
    pdf.addPage();
    pdf.sectionBanner("01", "Executive Summary", "EUDR Compliance Status at " + now.toISOString().slice(0, 10));

    pdf.metricRow([
      { label: "Evidence Readiness", value: `${readiness}%`, note: complianceStatus },
      { label: "EUDR Deadline", value: `${daysToDeadline}d`, note: "30 December 2026" },
      { label: "Health Grade", value: healthGrade, note: "Based on evidence + risk" },
      { label: "High-Risk Suppliers", value: highRiskCount, note: highRiskCount > 0 ? "Require immediate action" : "None identified" },
    ]);

    const narrative =
      readiness >= 80
        ? `${user.workspaceName} is substantially compliant with EUDR requirements. Evidence coverage stands at ${readiness}% across ${data.metrics.supplierCount} registered suppliers. The compliance programme is on track, with ${daysToDeadline} days remaining until the enforcement deadline.`
        : `${user.workspaceName} currently shows ${readiness}% evidence readiness — ${complianceStatus}. With ${daysToDeadline} days until the EUDR enforcement deadline of 30 December 2026, immediate action is required on ${data.metrics.supplierCount - data.suppliers.filter(s => s.evidence >= 80).length} underperforming suppliers.`;

    pdf.paragraph(narrative, { color: "#374151" });

    if (highRiskCount > 0) {
      pdf.alertBox(
        `⚠ ${highRiskCount} high-risk supplier${highRiskCount !== 1 ? "s" : ""} require immediate evidence remediation before the EUDR deadline.`,
        "warning",
      );
    } else {
      pdf.alertBox("✓ No high-risk suppliers identified. Maintain evidence quality as the deadline approaches.", "success");
    }

    // ── Section 02: Compliance Scorecard ───────────────────────────────
    pdf.addPage();
    pdf.sectionBanner("02", "Compliance Scorecard", "Evidence readiness, risk distribution, and coverage metrics");

    pdf.sectionKpi([
      { label: "Avg Evidence Readiness", value: `${readiness}%`, sub: complianceStatus },
      { label: "Suppliers Mapped", value: data.metrics.supplierCount, sub: "Total registered" },
      { label: "Production Plots", value: data.metrics.plotCount, sub: `${data.metrics.mappedHectares.toLocaleString("en")} ha` },
      { label: "Evidence Documents", value: data.documents.length, sub: "Uploaded & tracked" },
    ]);

    // Evidence readiness distribution
    const readinessBuckets = [
      { label: "0–25%", value: data.suppliers.filter(s => s.evidence <= 25).length },
      { label: "26–50%", value: data.suppliers.filter(s => s.evidence > 25 && s.evidence <= 50).length },
      { label: "51–75%", value: data.suppliers.filter(s => s.evidence > 50 && s.evidence <= 75).length },
      { label: "76–100%", value: data.suppliers.filter(s => s.evidence > 75).length },
    ];
    pdf.verticalBarChart(readinessBuckets, {
      title: "Supplier Evidence Distribution",
      height: 80,
      showValues: true,
    });

    // Risk breakdown donut
    const riskBreakdown = [
      { label: "Low", value: data.suppliers.filter(s => s.risk === "Low").length, color: "#16a34a" },
      { label: "Medium", value: data.suppliers.filter(s => s.risk === "Medium").length, color: "#d97706" },
      { label: "High", value: data.suppliers.filter(s => s.risk === "High").length, color: "#dc2626" },
      { label: "Unassessed", value: data.suppliers.filter(s => !["Low", "Medium", "High"].includes(s.risk ?? "")).length, color: "#94a3b8" },
    ].filter(b => b.value > 0);

    if (riskBreakdown.length > 0) {
      pdf.donutChart(riskBreakdown, {
        title: "Supplier Risk Distribution",
        centerValue: `${data.metrics.supplierCount}`,
        centerLabel: "suppliers",
        legendSide: "right",
      });
    }

    // ── Section 03: Supply Base Health ─────────────────────────────────
    pdf.addPage();
    pdf.sectionBanner("03", "Supply Base Health", "Readiness by country and commodity corridor");

    // Country-level breakdown
    const byCountry = new Map<string, { suppliers: number; totalEvidence: number; highRisk: number }>();
    for (const s of data.suppliers) {
      const cur = byCountry.get(s.country) ?? { suppliers: 0, totalEvidence: 0, highRisk: 0 };
      cur.suppliers++;
      cur.totalEvidence += s.evidence ?? 0;
      if (s.risk === "High") cur.highRisk++;
      byCountry.set(s.country, cur);
    }

    const countryRows = [...byCountry.entries()].map(([country, stats]) => {
      const avgReadiness = stats.suppliers > 0 ? Math.round(stats.totalEvidence / stats.suppliers) : 0;
      return [
        { value: country },
        { value: String(stats.suppliers) },
        { value: `${avgReadiness}%`, risk: avgReadiness < 50 ? "high" as const : avgReadiness < 80 ? "medium" as const : "low" as const },
        { value: stats.highRisk > 0 ? `${stats.highRisk} high-risk` : "None", risk: stats.highRisk > 0 ? "high" as const : "none" as const },
      ];
    }).sort((a, b) => {
      const ra = parseInt((a[2] as { value: string }).value) || 0;
      const rb = parseInt((b[2] as { value: string }).value) || 0;
      return ra - rb; // worst first
    });

    if (countryRows.length > 0) {
      pdf.riskHeatmapTable(
        ["Country", "Suppliers", "Avg. Readiness", "Risk Flags"],
        countryRows,
        {
          colWidths: [140, 80, 120, 159],
          title: "Country-Level Compliance Matrix",
        },
      );
    } else {
      pdf.paragraph("No supplier data available yet.", { color: "#6b7280" });
    }

    // ── Section 04: Risk Assessment ─────────────────────────────────────
    pdf.addPage();
    pdf.sectionBanner("04", "Risk Assessment", "High-risk suppliers and deforestation intelligence");

    const highRiskSuppliers = data.suppliers.filter(s => s.risk === "High").slice(0, 10);
    if (highRiskSuppliers.length > 0) {
      for (const sup of highRiskSuppliers) {
        pdf.supplierCard({
          name: sup.name,
          country: sup.country,
          commodity: sup.commodity,
          status: sup.status ?? "Active",
          risk: sup.risk ?? "Unassessed",
          evidence: sup.evidence ?? 0,
          plotCount: sup.plots ?? 0,
        });
      }
    } else {
      pdf.alertBox("No high-risk suppliers identified in your current workspace.", "success");
    }

    // GFW alerts
    const gfwAlerts = data.plots.filter(p => (p as { gfwAlertCount?: number }).gfwAlertCount && (p as { gfwAlertCount?: number }).gfwAlertCount! > 0);
    if (gfwAlerts.length > 0) {
      pdf.spacer(8);
      pdf.paragraph(`${gfwAlerts.length} production plot${gfwAlerts.length !== 1 ? "s" : ""} have active Global Forest Watch deforestation alerts. Review these plots immediately.`, {
        color: "#dc2626",
        bold: true,
      });
    }

    // ── Section 05: Recommended Actions ────────────────────────────────
    pdf.addPage();
    pdf.sectionBanner("05", "Recommended Actions", "Prioritised steps to achieve EUDR readiness");

    const recommendations: Array<{ title: string; body: string; severity: "critical" | "warning" | "success" | "info" }> = [];

    if (readiness < 80) {
      recommendations.push({
        title: `Accelerate evidence collection — ${Math.max(0, 80 - readiness)}% gap to minimum threshold`,
        body: `Evidence readiness stands at ${readiness}%. EUDR requires operators to demonstrate due diligence before placing goods on the EU market. Focus on suppliers with less than 50% evidence completion.`,
        severity: "critical",
      });
    }
    if (highRiskCount > 0) {
      recommendations.push({
        title: `Remediate ${highRiskCount} high-risk supplier${highRiskCount !== 1 ? "s" : ""}`,
        body: "High-risk suppliers represent EUDR compliance exposure. Obtain geo-coordinates, forest risk assessments, and deforestation-free declarations for all high-risk suppliers immediately.",
        severity: "critical",
      });
    }
    const noPortalCount = data.suppliers.filter(s => (s as { portalStatus?: string }).portalStatus !== "Completed").length;
    if (noPortalCount > 0) {
      recommendations.push({
        title: `Send portal invitations to ${noPortalCount} supplier${noPortalCount !== 1 ? "s" : ""}`,
        body: "Use the Terravyr supplier portal to collect deforestation-free declarations, plot coordinates, and supporting evidence directly from suppliers.",
        severity: "warning",
      });
    }
    recommendations.push({
      title: "Submit Due Diligence Statements before the enforcement deadline",
      body: `The EUDR enforcement deadline is 30 December 2026 (${daysToDeadline} days remaining). All DDS must be submitted to TRACES NT before goods can be placed on the EU market.`,
      severity: daysToDeadline < 90 ? "critical" : daysToDeadline < 180 ? "warning" : "info",
    });
    recommendations.push({
      title: "Establish a continuous monitoring programme",
      body: "Assign team members to conduct quarterly evidence reviews, monitor GFW deforestation alerts, and maintain supplier portal invitations on a rolling basis.",
      severity: "info",
    });

    recommendations.forEach((rec, i) => {
      pdf.numberedFinding(i + 1, rec.title, rec.body, rec.severity);
    });

    // ── Digital signature ───────────────────────────────────────────────
    pdf.addPage();
    const vHash = verificationHash(`${ref}:${checksum}`);
    pdf.digitalSignatureBlock({
      verificationHash: vHash,
      organizationName: user.workspaceName,
    });

    const buffer = await pdf.build();

    const prisma = getPrisma();
    await withDatabaseRetry(() =>
      prisma.$transaction([
        prisma.report.create({
          data: {
            id: reportId,
            workspaceId: user.workspaceId,
            title: `Board Compliance Report — ${now.toISOString().slice(0, 10)}`,
            type: "board_report",
            status: "generated",
            payload: { readiness, supplierCount: data.metrics.supplierCount, daysToDeadline },
          },
        }),
        prisma.exportRecord.create({ data: { reportId, format: "pdf", checksum } }),
        prisma.auditLog.create({
          data: {
            workspaceId: user.workspaceId,
            userId: user.id,
            action: "board_report.exported",
            entity: `report:${reportId}`,
            metadata: { ref, readiness },
          },
        }),
      ]),
      { label: "board-report-create" },
    );

    return pdfResponse(pdfFilename("board-report"), buffer);
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    if (error instanceof EntitlementError) return entitlementJson(error);
    throw error;
  }
}
