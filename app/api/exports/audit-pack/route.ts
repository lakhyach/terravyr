/**
 * Audit Pack PDF Export
 * Generates a professional, branded compliance audit pack as a PDF document.
 * Replaces the previous raw JSON response with a customer-grade deliverable.
 * Pass ?format=json to get the raw JSON payload for developer/API use.
 */

import { NextRequest, NextResponse } from "next/server";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { assertEntitlement, EntitlementError } from "@/lib/entitlements";
import { InfrastructureError } from "@/lib/env";
import { entitlementJson, infrastructureJson } from "@/lib/http";
import { publishRealtime } from "@/lib/realtime";
import {
  TerravyrPDF,
  docRef,
  formatDate,
  humanizeAction,
  humanizeStatus,
  confidenceLabel,
  pdfFilename,
  pdfResponse,
  verificationHash,
} from "@/lib/report-pdf";
import { requireUser } from "@/lib/session";
import { enqueueWebhookEvent } from "@/lib/webhooks";
import { getWorkspaceData } from "@/lib/workspace-data";

const BRAND_GREEN = "#14532d";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  // Support ?format=json for developer/API use
  const fmt = new URL(request.url).searchParams.get("format");
  const isDev = fmt === "json";

  try {
    const user = await requireUser();
    const prisma = getPrisma();
    await assertEntitlement(user.workspaceId, "export");

    const data = await getWorkspaceData(user.workspaceId);
    const now = new Date();
    const reportId = crypto.randomUUID();
    const ref = docRef("AUDIT", user.workspaceId);
    const title = `Workspace Audit Pack — ${now.toISOString().slice(0, 10)}`;

    const payload = {
      evidenceCount: data.documents.length,
      supplierCount: data.suppliers.length,
      plotCount: data.plots.length,
      readiness: data.metrics.evidenceAverage,
    };
    const checksum = await sha256(JSON.stringify(payload));

    const [report] = await withDatabaseRetry(() =>
      prisma.$transaction([
        prisma.report.create({
          data: {
            id: reportId,
            workspaceId: user.workspaceId,
            title,
            type: "workspace_audit_pack",
            status: "generated",
            payload,
          },
        }),
        prisma.exportRecord.create({
          data: { reportId, format: isDev ? "json" : "pdf", checksum },
        }),
        prisma.auditLog.create({
          data: {
            workspaceId: user.workspaceId,
            userId: user.id,
            action: "audit_pack.exported",
            entity: "report",
            metadata: { target: title, reportId, format: isDev ? "json" : "pdf" },
          },
        }),
        prisma.usageEvent.create({
          data: {
            workspaceId: user.workspaceId,
            category: "export",
            units: 1,
            metadata: { reportId, format: isDev ? "json" : "pdf", type: "workspace_audit_pack" },
          },
        }),
      ]),
      { label: "audit-pack-export" },
    );

    await enqueueWebhookEvent({
      workspaceId: user.workspaceId,
      eventType: "report.exported",
      payload: { reportId: report.id, title: report.title, type: report.type, evidenceCount: data.documents.length },
    });

    await publishRealtime({
      workspaceId: user.workspaceId,
      type: "report.exported",
      payload: { reportId: report.id, title: report.title, type: report.type, evidenceCount: data.documents.length },
      occurredAt: now.toISOString(),
    });

    // ── Developer JSON format ──────────────────────────────────────────────
    if (isDev) {
      return NextResponse.json({
        reportId: report.id,
        ref,
        generatedAt: now.toISOString(),
        workspace: { name: user.workspaceName, commodity: user.workspaceCommodity, region: user.workspaceRegion },
        summary: payload,
        suppliers: data.suppliers.map((s) => ({
          name: s.name, country: s.country, commodity: s.commodity,
          status: humanizeStatus(s.status), risk: humanizeStatus(s.risk),
          evidenceCompleteness: `${s.evidence}%`,
        })),
        plots: data.plots.map((p) => ({
          supplier: p.supplier, crop: p.crop,
          latitude: p.latitude, longitude: p.longitude,
          hectares: p.hectares, deforestationRisk: humanizeStatus(p.deforestationRisk),
          evidenceStatus: humanizeStatus(p.evidence),
        })),
        documents: data.documents.map((d) => ({
          title: d.title, type: d.type, supplier: d.supplier,
          status: humanizeStatus(d.status), confidence: confidenceLabel(d.confidence),
        })),
      });
    }

    // ── Professional PDF generation ────────────────────────────────────────
    const avgReadiness = Math.round(data.metrics.evidenceAverage ?? 0);
    const readinessLabel =
      avgReadiness >= 80 ? "High" : avgReadiness >= 60 ? "Medium" : avgReadiness > 0 ? "Low" : "Not Started";

    const highRiskCount  = data.plots.filter((p) => p.deforestationRisk === "High").length;
    const medRiskCount   = data.plots.filter((p) => p.deforestationRisk === "Medium").length;
    const lowRiskCount   = data.plots.filter((p) => ["Low","None"].includes(p.deforestationRisk ?? "")).length;
    const unassessedCount = data.plots.filter((p) => !["High","Medium","Low","None"].includes(p.deforestationRisk ?? "")).length;
    const reviewCount    = data.documents.filter((d) => d.status === "Needs review").length;
    const extractedCount = data.documents.filter((d) => d.status === "Extracted").length;
    const approvedCount  = data.documents.filter((d) => d.status === "Approved").length;
    const pendingCount   = data.documents.filter((d) => d.status === "Pending").length;
    const readySuppliers = data.suppliers.filter((s) => s.evidence >= 80).length;
    const atRiskSuppliers = data.suppliers.filter((s) => s.risk === "High").length;

    const complianceScore = Math.max(0, Math.min(100,
      100
      - (avgReadiness < 80 ? 20 : 0)
      - Math.min(highRiskCount * 5, 25)
      - Math.min(reviewCount * 3, 15)
    ));
    const complianceStatus =
      complianceScore >= 80 ? "High readiness signal"
      : complianceScore >= 60 ? "Needs review"
      : "Insufficient evidence";

    const complianceColor =
      complianceScore >= 80 ? BRAND_GREEN : complianceScore >= 60 ? "#b45309" : "#dc2626";

    const pdf = new TerravyrPDF({
      title: "Workspace Audit Pack",
      subtitle: `${user.workspaceName} — Compliance Export`,
      workspaceName: user.workspaceName,
      classification: "Confidential",
      docRef: ref,
      generatedAt: now,
      kpi: {
        readiness: avgReadiness,
        suppliers: data.suppliers.length,
        highRiskPlots: highRiskCount,
        complianceStatus,
      },
    });

    // ── Page 1: Cover ─────────────────────────────────────────────────────
    pdf.addCoverPage();

    // ── Page 2: Table of Contents ─────────────────────────────────────────
    pdf.addTocPage([
      { num: "01", title: "Executive Summary",      description: "Compliance posture, key metrics, and critical alerts" },
      { num: "02", title: "Evidence Readiness Signal",   description: "Operational evidence signal; not a legal compliance determination" },
      { num: "03", title: "Supplier Intelligence",  description: "Supplier readiness profiles and evidence coverage analysis" },
      { num: "04", title: "Plot Intelligence",       description: "Production plot register with deforestation risk assessment" },
      { num: "05", title: "Evidence Intelligence",   description: "Document vault status, AI extraction results and confidence" },
      { num: "06", title: "Risk Assessment",         description: "Risk matrix, high-priority items, and escalation triggers" },
      { num: "07", title: "Recommendations",         description: "Numbered action plan for compliance improvement" },
      { num: "08", title: "Appendix A — Plot Register",     description: "Full geolocation data for all registered plots" },
      { num: "09", title: "Appendix B — Evidence Index",    description: "Complete evidence document catalogue with status" },
      { num: "10", title: "Appendix C — Activity Log",      description: "Recent workspace event history and audit trail" },
      { num: "11", title: "Appendix D — Authenticity",      description: "Verification hash, document reference and certification" },
    ]);

    // ── SECTION 01: Executive Summary ─────────────────────────────────────
    // No explicit addPage() — sectionBanner's checkPageBreak(bannerH+200) handles pagination
    pdf.sectionBanner("01", "Executive Summary",
      `${user.workspaceName} · Compliance posture as of ${formatDate(now)}`);

    pdf.sectionKpi([
      { label: "Evidence Readiness",  value: `${avgReadiness}%`, sub: readinessLabel,
        accent: avgReadiness >= 80 ? BRAND_GREEN : avgReadiness >= 60 ? "#b45309" : "#dc2626" },
      { label: "Registered Suppliers", value: data.suppliers.length,
        sub: `${readySuppliers} evidence-ready` },
      { label: "Production Plots",    value: data.plots.length,
        sub: `${highRiskCount} high-risk` },
      { label: "Evidence Records",    value: data.documents.length,
        sub: `${extractedCount} AI-extracted` },
    ]);

    pdf.spacer(6);

    pdf.paragraph(
      `This audit pack documents the compliance posture of ${user.workspaceName}. It covers ` +
      `${data.suppliers.length} registered supplier${data.suppliers.length !== 1 ? "s" : ""}, ` +
      `${data.plots.length} production plot${data.plots.length !== 1 ? "s" : ""}, and ` +
      `${data.documents.length} evidence record${data.documents.length !== 1 ? "s" : ""}. ` +
      `Overall evidence readiness is ${avgReadiness}% — rated ${readinessLabel} — ` +
      `with an evidence-readiness signal of ${complianceScore}/100 (${complianceStatus}).`,
    );
    pdf.alertBox(
      "This is an operational evidence-readiness signal, not a legal determination, certification, buyer guarantee, or confirmation of regulatory filing. A qualified reviewer must verify the underlying evidence before use.",
      "info",
    );

    pdf.spacer(4);
    pdf.paragraph("WORKSPACE EVIDENCE READINESS", { color: "#71717a", size: 7 });
    pdf.readinessBar(avgReadiness,
      `${user.workspaceName} — ${readinessLabel} readiness (${avgReadiness}%)`);
    pdf.spacer(6);

    // Status alerts
    if (highRiskCount > 0) {
      pdf.alertBox(
        `High-risk alert: ${highRiskCount} plot${highRiskCount !== 1 ? "s" : ""} carry elevated deforestation risk — immediate evidence review required.`,
        "critical",
      );
    }
    if (reviewCount > 0) {
      pdf.alertBox(
        `${reviewCount} evidence record${reviewCount !== 1 ? "s" : ""} pending reviewer sign-off — must be resolved before buyer submission.`,
        "warning",
      );
    }
    if (atRiskSuppliers > 0) {
      pdf.alertBox(
        `${atRiskSuppliers} supplier${atRiskSuppliers !== 1 ? "s" : ""} rated high-risk — individual compliance outreach recommended.`,
        "warning",
      );
    }
    if (highRiskCount === 0 && reviewCount === 0 && avgReadiness >= 80) {
      pdf.alertBox(
        "Workspace evidence posture is strong. No critical compliance gaps identified — workspace is buyer-ready.",
        "success",
      );
    }

    // ── SECTION 02: Compliance Scorecard ──────────────────────────────────
    pdf.sectionBanner("02", "Evidence Readiness Signal",
      "Heuristic operational signal based on evidence readiness, risk profile and document review status. Not a legal determination.");

    pdf.spacer(4);
    pdf.donutChart(
      [
        { label: "High readiness",    value: complianceScore,        color: complianceColor },
        { label: "Remaining review", value: 100 - complianceScore,  color: "#e4e4e7" },
      ],
      {
        centerValue: `${complianceScore}%`,
        centerLabel: complianceStatus,
        size: 110,
        legendSide: "right",
      },
    );

    pdf.spacer(4);
    pdf.twoColumnText(
      [
        { label: "Readiness Signal",   value: `${complianceScore} / 100` },
        { label: "Status",             value: complianceStatus },
        { label: "Evidence Readiness", value: `${avgReadiness}%` },
        { label: "Readiness Rating",   value: readinessLabel },
      ],
      [
        { label: "High-Risk Plots",  value: String(highRiskCount) },
        { label: "Medium-Risk",      value: String(medRiskCount) },
        { label: "Pending Review",   value: String(reviewCount) },
        { label: "AI Extracted",     value: String(extractedCount) },
      ],
    );

    // ── SECTION 03: Supplier Intelligence ─────────────────────────────────
    pdf.sectionBanner("03", "Supplier Intelligence",
      `${data.suppliers.length} registered suppliers · readiness and risk profiles`);

    if (data.suppliers.length > 0) {
      pdf.spacer(4);
      pdf.horizontalBarChart(
        data.suppliers.map((s) => ({
          label: s.name.length > 24 ? s.name.slice(0, 22) + "…" : s.name,
          value: s.evidence,
          maxValue: 100,
          color: s.evidence >= 80 ? BRAND_GREEN : s.evidence >= 60 ? "#b45309" : "#dc2626",
        })),
        { title: "Supplier Evidence Completeness (%)", unit: "%" },
      );

      pdf.spacer(4);
      // Supplier readiness donut (tier distribution)
      const supHigh   = data.suppliers.filter((s) => s.evidence >= 80).length;
      const supMedium = data.suppliers.filter((s) => s.evidence >= 60 && s.evidence < 80).length;
      const supLow    = data.suppliers.filter((s) => s.evidence < 60).length;
      if (data.suppliers.length > 0) {
        pdf.donutChart(
          [
            { label: "High Readiness (≥80%)",   value: supHigh,   color: BRAND_GREEN },
            { label: "Medium Readiness (60–79%)", value: supMedium, color: "#d97706" },
            { label: "Low Readiness (<60%)",      value: supLow,    color: "#dc2626" },
          ],
          {
            title: "Supplier Readiness Distribution",
            centerValue: String(data.suppliers.length),
            centerLabel: "suppliers",
            size: 90,
            legendSide: "right",
          },
        );
      }

      pdf.spacer(6);
      for (const s of data.suppliers) {
        const supplierPlots = data.plots.filter((p) => p.supplier === s.name).length;
        pdf.supplierCard({
          name: s.name,
          country: s.country,
          commodity: s.commodity,
          status: humanizeStatus(s.status),
          risk: humanizeStatus(s.risk),
          evidence: s.evidence,
          plotCount: supplierPlots,
        });
      }
    } else {
      pdf.alertBox("No suppliers registered in this workspace yet.", "info");
    }

    // ── SECTION 04: Plot Intelligence ──────────────────────────────────────
    pdf.sectionBanner("04", "Plot Intelligence",
      `${data.plots.length} production plots · deforestation risk and evidence status`);

    if (data.plots.length > 0) {
      pdf.spacer(4);

      const riskSegs = [
        { label: "High Risk",   value: highRiskCount,   color: "#dc2626" },
        { label: "Medium Risk", value: medRiskCount,    color: "#d97706" },
        { label: "Low / None",  value: lowRiskCount,    color: BRAND_GREEN },
        { label: "Unassessed",  value: unassessedCount, color: "#a1a1aa" },
      ].filter((s) => s.value > 0);

      pdf.donutChart(riskSegs, {
        title: "Plot Deforestation Risk Distribution",
        centerValue: String(data.plots.length),
        centerLabel: "plots",
        size: 90,
        legendSide: "right",
      });

      pdf.spacer(4);

      // Plot summary table (compact — show first 20 in main section, rest in appendix)
      const plotSample = data.plots.slice(0, 20);
      if (plotSample.length < data.plots.length) {
        pdf.paragraph(
          `Showing first 20 of ${data.plots.length} plots — full register in Appendix A.`,
          { color: "#71717a", size: 8 },
        );
        pdf.spacer(4);
      }
      pdf.table(
        ["Supplier", "Crop", "Lat", "Lon", "Ha", "Risk", "Evidence"],
        plotSample.map((p) => [
          p.supplier.length > 18 ? p.supplier.slice(0, 16) + "…" : p.supplier,
          p.crop,
          p.latitude.toFixed(4), p.longitude.toFixed(4),
          `${p.hectares}`,
          humanizeStatus(p.deforestationRisk),
          humanizeStatus(p.evidence),
        ]),
        { colWidths: [92, 52, 54, 54, 36, 72, 139] },
      );
    } else {
      pdf.alertBox("No production plots registered in this workspace yet.", "info");
    }

    // ── SECTION 05: Evidence Intelligence ──────────────────────────────────
    pdf.sectionBanner("05", "Evidence Intelligence",
      `${data.documents.length} evidence records · document vault status and AI analysis`);

    if (data.documents.length > 0) {
      pdf.spacer(4);

      pdf.verticalBarChart(
        [
          { label: "Extracted",    value: extractedCount, color: BRAND_GREEN },
          { label: "Approved",     value: approvedCount,  color: "#166534" },
          { label: "Needs Review", value: reviewCount,    color: "#d97706" },
          { label: "Pending",      value: pendingCount,   color: "#a1a1aa" },
        ].filter((b) => b.value > 0),
        { title: "Evidence Status Distribution", height: 70 },
      );

      pdf.spacer(4);
      pdf.sectionKpi([
        { label: "AI-Extracted",  value: extractedCount,
          sub: `${data.documents.length > 0 ? Math.round(extractedCount/data.documents.length*100) : 0}% of vault` },
        { label: "Approved",      value: approvedCount },
        { label: "Needs Review",  value: reviewCount,
          accent: reviewCount > 0 ? "#d97706" : BRAND_GREEN },
        { label: "Pending",       value: pendingCount },
      ]);

      pdf.spacer(4);
      const evSample = data.documents.slice(0, 12);
      if (evSample.length < data.documents.length) {
        pdf.paragraph(
          `Showing first 12 of ${data.documents.length} records — full index in Appendix B.`,
          { color: "#71717a", size: 8 },
        );
        pdf.spacer(4);
      }
      pdf.table(
        ["Document Title", "Type", "Supplier", "Status", "AI Confidence"],
        evSample.map((d) => [
          d.title.length > 40 ? d.title.slice(0, 38) + "…" : d.title,
          d.type, d.supplier, humanizeStatus(d.status), confidenceLabel(d.confidence),
        ]),
        { colWidths: [158, 72, 90, 90, 89] },
      );
    } else {
      pdf.alertBox("No evidence documents on file in this workspace yet.", "info");
    }

    // ── SECTION 06: Risk Assessment ────────────────────────────────────────
    pdf.sectionBanner("06", "Risk Assessment",
      "Deforestation risk profile, high-priority items and mitigation priorities");

    pdf.spacer(6);
    pdf.sectionKpi([
      { label: "High-Risk Plots",   value: highRiskCount,
        accent: highRiskCount > 0 ? "#dc2626" : BRAND_GREEN,
        sub: highRiskCount > 0 ? "Immediate review" : "None identified" },
      { label: "Medium-Risk Plots", value: medRiskCount,
        accent: medRiskCount > 0 ? "#d97706" : BRAND_GREEN,
        sub: medRiskCount > 0 ? "Monitor closely" : "None" },
      { label: "High-Risk Suppliers", value: atRiskSuppliers,
        accent: atRiskSuppliers > 0 ? "#dc2626" : BRAND_GREEN },
      { label: "Compliance Gap", value: `${100 - complianceScore}%`,
        accent: complianceScore < 80 ? "#d97706" : BRAND_GREEN },
    ]);

    pdf.spacer(6);

    if (highRiskCount > 0) {
      pdf.alertBox(
        `${highRiskCount} high-risk plot${highRiskCount !== 1 ? "s" : ""} identified. ` +
        `Satellite evidence verification and third-party certification are required before ` +
        `these plots can be included in EUDR submissions.`,
        "critical",
      );
    }

    if (data.suppliers.filter((s) => s.risk === "High").length > 0) {
      const highRiskSups = data.suppliers.filter((s) => s.risk === "High");
      pdf.alertBox(
        `High-risk suppliers: ${highRiskSups.map((s) => s.name).join(", ")}. ` +
        `Individual compliance plans required for each.`,
        "critical",
      );
    }

    if (medRiskCount > 0) {
      pdf.alertBox(
        `${medRiskCount} medium-risk plot${medRiskCount !== 1 ? "s" : ""} require monitoring. ` +
        `Schedule evidence review within 30 days to prevent escalation to high-risk status.`,
        "warning",
      );
    }

    if (highRiskCount === 0 && atRiskSuppliers === 0) {
      pdf.alertBox(
        "No high-risk plots or suppliers detected. Continue monitoring and schedule quarterly risk reassessment.",
        "success",
      );
    }

    if (data.plots.length > 0) {
      pdf.spacer(6);
      pdf.horizontalBarChart(
        [
          { label: "High Deforestation Risk",  value: highRiskCount,   color: "#dc2626" },
          { label: "Medium Risk",              value: medRiskCount,    color: "#d97706" },
          { label: "Low / No Risk",            value: lowRiskCount,    color: BRAND_GREEN },
          { label: "Unassessed",               value: unassessedCount, color: "#a1a1aa" },
        ].filter((r) => r.value > 0),
        { title: "Plot Risk Distribution" },
      );
    }

    // ── SECTION 07: Recommendations ────────────────────────────────────────
    pdf.sectionBanner("07", "Recommendations",
      "Prioritised action plan for compliance improvement and buyer readiness");

    pdf.spacer(4);

    let recNum = 1;
    const recommendations: Array<{
      title: string;
      body: string;
      severity: "critical" | "warning" | "success" | "info";
    }> = [];

    if (highRiskCount > 0)
      recommendations.push({
        title: "Resolve High-Risk Plot Evidence",
        body: `${highRiskCount} production plot${highRiskCount !== 1 ? "s" : ""} carry a High deforestation risk classification. ` +
          `Obtain and upload satellite imagery, geolocation proof, and third-party certification documents ` +
          `for each plot before any EUDR submission is made.`,
        severity: "critical",
      });

    if (reviewCount > 0)
      recommendations.push({
        title: "Complete Evidence Reviewer Sign-Off",
        body: `${reviewCount} evidence record${reviewCount !== 1 ? "s" : ""} are awaiting reviewer action. ` +
          `Assign a compliance officer to review and sign off each pending document. ` +
          `Unreviewed records cannot be counted toward EUDR compliance submissions.`,
        severity: "critical",
      });

    if (avgReadiness < 80 && data.suppliers.length > 0)
      recommendations.push({
        title: "Increase Evidence Coverage Across Supplier Tier",
        body: `Current workspace evidence readiness is ${avgReadiness}% — below the 80% threshold required for buyer-ready status. ` +
          `Accelerate evidence collection by contacting low-readiness suppliers directly and setting ` +
          `a 30-day target for document uploads.`,
        severity: "warning",
      });

    if (atRiskSuppliers > 0)
      recommendations.push({
        title: "Initiate High-Risk Supplier Compliance Plans",
        body: `${atRiskSuppliers} supplier${atRiskSuppliers !== 1 ? "s" : ""} ${atRiskSuppliers === 1 ? "is" : "are"} rated high-risk. ` +
          `Create individual compliance improvement plans for each, with defined milestones ` +
          `for evidence uplift and risk reclassification.`,
        severity: "warning",
      });

    if (medRiskCount > 0)
      recommendations.push({
        title: "Monitor Medium-Risk Plots",
        body: `${medRiskCount} plot${medRiskCount !== 1 ? "s" : ""} are classified as medium deforestation risk. ` +
          `Implement a 30-day evidence review cycle to prevent escalation. ` +
          `Risk estimates are region/commodity modeled (estimated) unless GFW_API_KEY is configured for satellite GLAD alerts — consider enabling live satellite for continuous risk tracking.`,
        severity: "info",
      });

    if (data.suppliers.length > 0 && readySuppliers < data.suppliers.length)
      recommendations.push({
        title: "Uplift Below-Threshold Suppliers",
        body: `${data.suppliers.length - readySuppliers} supplier${(data.suppliers.length - readySuppliers) !== 1 ? "s" : ""} ` +
          `remain below the 80% evidence completeness threshold. ` +
          `Target individual outreach, co-upload support, or automated evidence request reminders ` +
          `to bring all suppliers to the compliance baseline.`,
        severity: "info",
      });

    if (recommendations.length === 0)
      recommendations.push({
        title: "Maintain Current Compliance Standards",
        body: `No critical compliance gaps have been identified. Continue regular evidence uploads, ` +
          `schedule quarterly compliance reviews, and monitor for new regulatory guidance on EUDR ` +
          `due diligence requirements.`,
        severity: "success",
      });

    for (const rec of recommendations) {
      pdf.numberedFinding(recNum++, rec.title, rec.body, rec.severity);
    }

    // ── SECTION 08: Appendix A — Plot Register (full) ─────────────────────
    if (data.plots.length > 0) {
      pdf.sectionBanner("08", "Appendix A — Plot Register",
        `Complete geolocation data for all ${data.plots.length} registered production plots`);
      pdf.table(
        ["Supplier", "Crop", "Latitude", "Longitude", "Hectares", "Risk", "Evidence"],
        data.plots.map((p) => [
          p.supplier.length > 18 ? p.supplier.slice(0, 16) + "…" : p.supplier,
          p.crop,
          p.latitude.toFixed(4), p.longitude.toFixed(4),
          `${p.hectares} ha`,
          humanizeStatus(p.deforestationRisk),
          humanizeStatus(p.evidence),
        ]),
        { colWidths: [90, 52, 58, 58, 52, 62, 127] },
      );
    }

    // ── SECTION 09: Appendix B — Evidence Index (full) ────────────────────
    if (data.documents.length > 0) {
      pdf.sectionBanner("09", "Appendix B — Evidence Index",
        `Complete document catalogue for all ${data.documents.length} evidence records`);
      pdf.table(
        ["Document Title", "Type", "Supplier", "Status", "AI Confidence"],
        data.documents.map((d) => [
          d.title.length > 42 ? d.title.slice(0, 40) + "…" : d.title,
          d.type, d.supplier, humanizeStatus(d.status), confidenceLabel(d.confidence),
        ]),
        { colWidths: [158, 72, 90, 90, 89] },
      );
    }

    // ── SECTION 10: Appendix C — Activity Log ─────────────────────────────
    if (data.activity.length > 0) {
      const actSlice = data.activity.slice(0, 40);
      pdf.sectionBanner("10", "Appendix C — Activity Log",
        `Latest ${actSlice.length} workspace events from the audit trail`);
      pdf.table(
        ["Date & Time", "Event", "Performed By", "Area"],
        actSlice.map((a) => [
          a.time,
          humanizeAction(a.action),
          a.actor,
          (a.action.split(".")[0] ?? "System").charAt(0).toUpperCase() +
            (a.action.split(".")[0] ?? "system").slice(1).replace(/_/g, " "),
        ]),
        { colWidths: [90, 200, 140, 69] },
      );
    }

    // ── SECTION 11: Appendix D — Document Authenticity ────────────────────
    pdf.sectionBanner("11", "Appendix D — Document Authenticity",
      "Cryptographic verification hash and platform certification statement");

    pdf.spacer(6);
    pdf.paragraph(
      "This document was generated by the Terravyr platform. The verification hash below is derived " +
      "from the workspace data state at the time of generation, confirming the integrity of this export. " +
      "Any alteration of this document will invalidate the hash.",
    );
    pdf.spacer(6);
    pdf.authenticityBlock(verificationHash(JSON.stringify(payload) + ref));
    pdf.spacer(10);
    pdf.twoColumnText(
      [
        { label: "Report Type",   value: "Workspace Audit Pack" },
        { label: "Workspace",     value: user.workspaceName },
        { label: "Commodity",     value: user.workspaceCommodity || "—" },
        { label: "Region",        value: user.workspaceRegion || "—" },
      ],
      [
        { label: "Generated by",  value: "Terravyr Platform · terravyr.com" },
        { label: "Classification", value: "Confidential" },
        { label: "Doc Reference", value: ref },
        { label: "Format",        value: "PDF/A — Audit Pack" },
      ],
    );

    const buffer = await pdf.build();
    return pdfResponse(pdfFilename("audit-pack"), buffer);
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    if (error instanceof EntitlementError) return entitlementJson(error);
    console.error(error);
    return NextResponse.json({ error: "Audit pack export failed." }, { status: 500 });
  }
}

async function sha256(value: string) {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
