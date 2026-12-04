/**
 * Supplier Summary PDF Export
 * Professional per-workspace supplier readiness report with branding.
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
    const ref = docRef("SUPP", user.workspaceId);

    const avgReadiness = Math.round(data.metrics.evidenceAverage ?? 0);
    const highRisk = data.suppliers.filter((s) => s.risk === "High").length;
    const evidenceReady = data.suppliers.filter((s) => s.evidence >= 80).length;

    const BRAND_G = "#14532d";

    const pdf = new TerravyrPDF({
      title: "Supplier Readiness Summary",
      subtitle: `${user.workspaceName} — ${formatDate(now)}`,
      workspaceName: user.workspaceName,
      classification: "Confidential",
      docRef: ref,
      generatedAt: now,
      kpi: { readiness: avgReadiness, suppliers: data.suppliers.length, highRiskPlots: highRisk },
    });

    pdf.addCoverPage();

    // ── SECTION 01: Overview ─────────────────────────────────────────────
    pdf.addPage();
    pdf.sectionBanner("01", "Supplier Readiness Overview",
      `${data.suppliers.length} suppliers registered · evidence completeness and risk profile`);

    pdf.sectionKpi([
      { label: "Total Suppliers",    value: data.suppliers.length },
      { label: "Evidence Ready",     value: evidenceReady,
        sub: "Suppliers with ≥80% completeness", accent: evidenceReady > 0 ? BRAND_G : "#d97706" },
      { label: "High Risk",          value: highRisk,
        sub: "Deforestation risk flags", accent: highRisk > 0 ? "#dc2626" : BRAND_G },
      { label: "Average Readiness",  value: `${avgReadiness}%`,
        accent: avgReadiness >= 80 ? BRAND_G : avgReadiness >= 60 ? "#b45309" : "#dc2626" },
    ]);

    pdf.spacer(8);
    pdf.paragraph("WORKSPACE EVIDENCE READINESS", { color: "#71717a", size: 7 });
    pdf.readinessBar(avgReadiness, `${user.workspaceName} — ${avgReadiness}% average`);
    pdf.spacer(10);

    if (data.suppliers.length === 0) {
      pdf.alertBox("No supplier records have been registered yet. Add suppliers to generate a readiness summary.", "info");
    } else {
      // Readiness distribution donut
      const supHigh   = data.suppliers.filter((s) => s.evidence >= 80).length;
      const supMedium = data.suppliers.filter((s) => s.evidence >= 60 && s.evidence < 80).length;
      const supLow    = data.suppliers.filter((s) => s.evidence < 60).length;
      pdf.donutChart(
        [
          { label: "High Readiness (≥80%)",    value: supHigh,   color: BRAND_G },
          { label: "Medium Readiness (60–79%)", value: supMedium, color: "#d97706" },
          { label: "Low Readiness (<60%)",       value: supLow,    color: "#dc2626" },
        ],
        {
          title: "Supplier Readiness Distribution",
          centerValue: String(data.suppliers.length),
          centerLabel: "suppliers",
          size: 120,
          legendSide: "right",
        },
      );

      pdf.spacer(6);
      pdf.horizontalBarChart(
        data.suppliers.map((s) => ({
          label: s.name.length > 24 ? s.name.slice(0, 22) + "…" : s.name,
          value: s.evidence,
          maxValue: 100,
          color: s.evidence >= 80 ? BRAND_G : s.evidence >= 60 ? "#b45309" : "#dc2626",
        })),
        { title: "Evidence Completeness by Supplier (%)", unit: "%" },
      );

      if (highRisk > 0) {
        pdf.spacer(4);
        pdf.alertBox(`${highRisk} supplier(s) have elevated deforestation risk and require priority evidence submission.`, "critical");
      }

      // ── SECTION 02: Supplier Profiles ──────────────────────────────────
      pdf.checkPageBreak(100);
      pdf.sectionBanner("02", "Supplier Profiles",
        "Individual readiness and risk assessment per registered supplier");
      pdf.spacer(6);

      for (const s of data.suppliers) {
        const supplierPlots = data.plots.filter((p) => p.supplier === s.name).length;
        const supplierDocs  = data.documents.filter((d) => d.supplier === s.name).length;
        pdf.supplierCard({
          name: s.name,
          country: s.country,
          commodity: s.commodity,
          status: humanizeStatus(s.status),
          risk: humanizeStatus(s.risk),
          evidence: s.evidence,
          plotCount: supplierPlots,
          docCount: supplierDocs,
        });
      }

      // ── SECTION 03: Plot Coverage ───────────────────────────────────────
      if (data.plots.length > 0) {
        pdf.checkPageBreak(100);
        pdf.sectionBanner("03", "Plot Coverage by Supplier",
          `${data.plots.length} production plots across ${new Set(data.plots.map((p) => p.supplier)).size} suppliers`);
        const plotsBySupplier = data.plots.reduce<Record<string, number>>((acc, p) => {
          acc[p.supplier] = (acc[p.supplier] ?? 0) + 1;
          return acc;
        }, {});
        pdf.table(
          ["Supplier", "Plot Count", "Total Hectares", "Risk Summary"],
          data.suppliers.map((s) => {
            const sp = data.plots.filter((p) => p.supplier === s.name);
            const totalHa = sp.reduce((sum, p) => sum + (p.hectares ?? 0), 0);
            const hrP = sp.filter((p) => p.deforestationRisk === "High").length;
            return [s.name, plotsBySupplier[s.name] ?? 0, `${totalHa.toFixed(1)} ha`, hrP > 0 ? `${hrP} High Risk` : "Low Risk"];
          }),
          { colWidths: [190, 80, 100, 129] },
        );
      }

      // ── SECTION 04: Evidence by Supplier ───────────────────────────────
      if (data.documents.length > 0) {
        pdf.checkPageBreak(100);
        pdf.sectionBanner("04", "Evidence by Supplier",
          `${data.documents.length} evidence records across all suppliers`);
        const docsBySupplier = data.documents.reduce<Record<string, number>>((acc, d) => {
          const key = d.supplier || "Unassigned";
          acc[key] = (acc[key] ?? 0) + 1;
          return acc;
        }, {});
        pdf.table(
          ["Supplier", "Evidence Count", "Avg AI Confidence", "Readiness"],
          data.suppliers.map((s) => {
            const docs = data.documents.filter((d) => d.supplier === s.name);
            const avgConf = docs.length
              ? Math.round(docs.reduce((sum, d) => sum + (d.confidence ?? 0), 0) / docs.length)
              : 0;
            return [s.name, docsBySupplier[s.name] ?? 0, confidenceLabel(avgConf), `${s.evidence}%`];
          }),
          { colWidths: [175, 90, 120, 114] },
        );
      }
    }

    // Authenticity
    pdf.checkPageBreak(100);
    pdf.sectionHeading("Document Authenticity");
    pdf.spacer(8);
    pdf.authenticityBlock(verificationHash(ref + data.suppliers.length));

    const buffer = await pdf.build();
    return pdfResponse(pdfFilename("supplier-summary"), buffer);
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return new Response("Supplier summary export failed.", { status: 500 });
  }
}
