/**
 * Compliance Report PDF Export
 * Professional EUDR / deforestation-free trade compliance dossier.
 */

import { InfrastructureError } from "@/lib/env";
import { infrastructureJson } from "@/lib/http";
import {
  TerravyrPDF,
  docRef,
  formatDate,
  humanizeStatus,
  confidenceLabel,
  pdfFilename,
  pdfResponse,
  verificationHash,
} from "@/lib/report-pdf";
import { requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";
import { enforceExportEntitlement } from "@/lib/export-auth";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireUser();
    const entitlementResponse = await enforceExportEntitlement(user.workspaceId);
    if (entitlementResponse) return entitlementResponse;
    const data = await getWorkspaceData(user.workspaceId);
    const now = new Date();
    const ref = docRef("COMP", user.workspaceId);

    const avgReadiness = Math.round(data.metrics.evidenceAverage ?? 0);
    const highRiskPlots = data.plots.filter((p) => p.deforestationRisk === "High");
    const mediumRiskPlots = data.plots.filter((p) => p.deforestationRisk === "Medium");
    const unassessedPlots = data.plots.filter((p) => p.deforestationRisk === "Unassessed" || p.deforestationRisk === "Unknown");
    const pendingDocs = data.documents.filter((d) => d.status === "Needs review");
    const extractedDocs = data.documents.filter((d) => d.status === "Extracted");

    // Compliance score (simplified calculation)
    let complianceScore = 100;
    if (avgReadiness < 80) complianceScore -= 20;
    if (highRiskPlots.length > 0) complianceScore -= Math.min(highRiskPlots.length * 5, 25);
    if (pendingDocs.length > 0) complianceScore -= Math.min(pendingDocs.length * 3, 15);
    if (unassessedPlots.length > 0) complianceScore -= Math.min(unassessedPlots.length * 2, 10);
    complianceScore = Math.max(0, Math.min(100, complianceScore));

    const complianceStatus =
      complianceScore >= 80 ? "Compliant"
      : complianceScore >= 60 ? "Partially Compliant"
      : "Non-Compliant";

    const pdf = new TerravyrPDF({
      title: "Compliance Report",
      subtitle: `EUDR Readiness — ${user.workspaceName}`,
      workspaceName: user.workspaceName,
      classification: "Confidential",
      docRef: ref,
      generatedAt: now,
      kpi: {
        readiness: avgReadiness,
        suppliers: data.suppliers.length,
        highRiskPlots: highRiskPlots.length,
        complianceStatus,
      },
    });

    const BRAND_G = "#14532d";

    // Cover page
    pdf.addCoverPage();

    // ── SECTION 01: Executive Summary ────────────────────────────────────
    pdf.addPage();
    pdf.sectionBanner("01", "Executive Summary",
      `EUDR readiness assessment for ${user.workspaceName} · ${formatDate(now)}`);

    pdf.paragraph(
      `This compliance report assesses the EUDR readiness of ${user.workspaceName} as of ${formatDate(now)}. ` +
      `The workspace covers ${data.suppliers.length} supplier${data.suppliers.length !== 1 ? "s" : ""}, ` +
      `${data.plots.length} production plot${data.plots.length !== 1 ? "s" : ""}, and ` +
      `${data.documents.length} evidence record${data.documents.length !== 1 ? "s" : ""}.`,
    );

    pdf.spacer(10);
    pdf.sectionKpi([
      { label: "Compliance Score",   value: `${complianceScore}%`, sub: complianceStatus,
        accent: complianceScore >= 80 ? BRAND_G : complianceScore >= 60 ? "#b45309" : "#dc2626" },
      { label: "Evidence Readiness", value: `${avgReadiness}%`, sub: "Avg across suppliers" },
      { label: "High-Risk Plots",    value: highRiskPlots.length,
        sub: "Require immediate action", accent: highRiskPlots.length > 0 ? "#dc2626" : BRAND_G },
      { label: "Pending Sign-off",   value: pendingDocs.length,
        sub: "Evidence awaiting review", accent: pendingDocs.length > 0 ? "#d97706" : BRAND_G },
    ]);

    pdf.spacer(8);
    if (highRiskPlots.length > 0) {
      pdf.alertBox(`${highRiskPlots.length} plot(s) carry high deforestation risk — priority evidence collection required.`, "critical");
    }
    if (pendingDocs.length > 0) {
      pdf.alertBox(`${pendingDocs.length} evidence record(s) are awaiting reviewer sign-off.`, "warning");
    }
    if (highRiskPlots.length === 0 && pendingDocs.length === 0 && avgReadiness >= 80) {
      pdf.alertBox("All compliance checks pass. Workspace is ready for buyer submission.", "success");
    }

    // ── SECTION 02: Compliance Scorecard ─────────────────────────────────
    pdf.spacer(12);
    pdf.sectionBanner("02", "Compliance Scorecard",
      "EUDR compliance score visualisation — evidence readiness and risk profile");

    pdf.spacer(8);
    pdf.donutChart(
      [
        { label: "Compliant",     value: complianceScore,        color: complianceScore >= 80 ? BRAND_G : complianceScore >= 60 ? "#d97706" : "#dc2626" },
        { label: "Non-Compliant", value: 100 - complianceScore,  color: "#e4e4e7" },
      ],
      {
        centerValue: `${complianceScore}%`,
        centerLabel: complianceStatus,
        size: 140,
        legendSide: "right",
      },
    );

    pdf.spacer(6);
    pdf.paragraph("COMPLIANCE SCORE", { color: "#71717a", size: 7 });
    pdf.readinessBar(complianceScore, `${complianceStatus} — ${complianceScore}/100`);

    // Compliance assessment checklist
    pdf.spacer(8);
    const checkItems: Array<{ label: string; status: string; ok: boolean }> = [
      { label: "Supplier evidence completeness", status: avgReadiness >= 80 ? "Satisfactory" : `Below threshold (${avgReadiness}% vs 80%)`, ok: avgReadiness >= 80 },
      { label: "Deforestation risk — High",      status: highRiskPlots.length === 0 ? "No high-risk plots" : `${highRiskPlots.length} plot(s) flagged`, ok: highRiskPlots.length === 0 },
      { label: "Deforestation risk — Medium",    status: mediumRiskPlots.length === 0 ? "No medium-risk plots" : `${mediumRiskPlots.length} plot(s) under monitoring`, ok: mediumRiskPlots.length === 0 },
      { label: "Evidence review status",         status: pendingDocs.length === 0 ? "All evidence reviewed" : `${pendingDocs.length} record(s) pending`, ok: pendingDocs.length === 0 },
      { label: "Plot geolocation coverage",      status: unassessedPlots.length === 0 ? "All plots assessed" : `${unassessedPlots.length} unassessed`, ok: unassessedPlots.length === 0 },
      { label: "AI extraction quality",          status: extractedDocs.length > 0 ? `${extractedDocs.length} document(s) extracted` : "No AI extractions", ok: extractedDocs.length > 0 },
    ];
    pdf.table(
      ["Assessment Area", "Status", "Result"],
      checkItems.map((item) => [item.label, item.status, item.ok ? "✓  Pass" : "⚠  Review"]),
      { colWidths: [150, 270, 79] },
    );

    // ── SECTION 03: Supplier Intelligence ────────────────────────────────
    if (data.suppliers.length > 0) {
      pdf.checkPageBreak(120);
      pdf.sectionBanner("03", "Supplier Compliance Profile",
        "Evidence completeness and deforestation risk by supplier");

      pdf.spacer(6);
      pdf.horizontalBarChart(
        data.suppliers.map((s) => ({
          label: s.name.length > 22 ? s.name.slice(0, 20) + "…" : s.name,
          value: s.evidence,
          maxValue: 100,
          color: s.evidence >= 80 ? BRAND_G : s.evidence >= 60 ? "#b45309" : "#dc2626",
        })),
        { title: "Evidence Completeness by Supplier (%)", unit: "%" },
      );

      pdf.spacer(6);
      pdf.table(
        ["Supplier", "Country", "Commodity", "Deforestation Risk", "Evidence (%)"],
        data.suppliers.map((s) => [s.name, s.country, s.commodity, humanizeStatus(s.risk), `${s.evidence}%`]),
        { colWidths: [130, 80, 80, 120, 89] },
      );
    }

    // ── SECTION 04: Risk & Evidence Details ──────────────────────────────
    if (highRiskPlots.length > 0) {
      pdf.checkPageBreak(100);
      pdf.sectionBanner("04", "High-Risk Plot Details",
        "Plots requiring immediate evidence collection and verification");
      pdf.table(
        ["Supplier", "Crop", "Coordinates", "Area", "Evidence Status"],
        highRiskPlots.map((p) => [p.supplier, p.crop, `${p.latitude.toFixed(4)}°, ${p.longitude.toFixed(4)}°`, `${p.hectares} ha`, humanizeStatus(p.evidence)]),
        { colWidths: [120, 60, 130, 60, 129] },
      );
    }

    if (data.documents.length > 0) {
      pdf.checkPageBreak(100);
      pdf.sectionBanner("05", "Evidence Document Register",
        `${data.documents.length} evidence records on file`);
      pdf.table(
        ["Document Title", "Supplier", "Status", "AI Confidence"],
        data.documents.map((d) => [d.title.length > 50 ? d.title.slice(0, 47) + "…" : d.title, d.supplier, humanizeStatus(d.status), confidenceLabel(d.confidence)]),
        { colWidths: [175, 100, 100, 124] },
      );
    }

    // ── SECTION 06: Recommendations ──────────────────────────────────────
    pdf.checkPageBreak(120);
    pdf.sectionBanner("06", "Recommendations",
      "Prioritised actions to achieve and maintain EUDR compliance");
    pdf.spacer(8);

    let recIdx = 1;
    if (highRiskPlots.length > 0)
      pdf.numberedFinding(recIdx++, "Resolve High-Risk Plot Evidence",
        `Collect and submit deforestation evidence for ${highRiskPlots.length} high-risk plot(s) as a priority before any EUDR submission.`, "critical");
    if (pendingDocs.length > 0)
      pdf.numberedFinding(recIdx++, "Complete Evidence Sign-Off",
        `${pendingDocs.length} record(s) are awaiting reviewer approval — assign a compliance officer to complete sign-off.`, "warning");
    if (avgReadiness < 80 && data.suppliers.length > 0)
      pdf.numberedFinding(recIdx++, "Increase Supplier Evidence Coverage",
        `Workspace readiness is ${avgReadiness}% — below the 80% threshold. Contact low-readiness suppliers and set a 30-day collection target.`, "warning");
    if (unassessedPlots.length > 0)
      pdf.numberedFinding(recIdx++, "Complete Risk Assessment for Unassessed Plots",
        `${unassessedPlots.length} plot(s) have no deforestation risk classification. Conduct satellite analysis or third-party assessment.`, "info");
    pdf.numberedFinding(recIdx++, "Legal scope", "This export is prepared for due diligence under Reg. 2023/1115, not a legal determination or filing confirmation.", "info");
    if (recIdx === 1)
      pdf.numberedFinding(recIdx, "Maintain Compliance Standards",
        "Workspace is in good compliance standing. Schedule quarterly evidence reviews and monitor for EUDR regulatory updates.", "success");

    // ── Authenticity ──────────────────────────────────────────────────────
    pdf.checkPageBreak(160);
    pdf.sectionHeading("Document Authenticity");
    pdf.spacer(8);
    pdf.authenticityBlock(verificationHash(ref + JSON.stringify(payload(data))));
    pdf.spacer(10);
    pdf.label("Report Type",    "EUDR Compliance Assessment");
    pdf.label("Workspace",      user.workspaceName);
    pdf.label("Generated by",   "Terravyr Platform · terravyr.com");
    pdf.label("Classification", "Confidential");

    const buffer = await pdf.build();
    return pdfResponse(pdfFilename("compliance-report"), buffer);
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return new Response("Compliance report export failed.", { status: 500 });
  }
}

function payload(data: { documents: { length: number }; suppliers: { length: number }; plots: { length: number } }) {
  return { d: data.documents.length, s: data.suppliers.length, p: data.plots.length };
}
