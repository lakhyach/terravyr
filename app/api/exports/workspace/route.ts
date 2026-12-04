/**
 * Workspace Data XLSX Export
 * Multi-sheet professional spreadsheet: Suppliers · Plots · Evidence · Activity.
 */

import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson } from "@/lib/http";
import {
  humanizeAction,
  humanizeStatus,
  docRef,
  formatDate,
  formatDateTime,
} from "@/lib/report-pdf";
import { buildExecutiveXlsx, xlsxFilename, xlsxResponse } from "@/lib/report-xlsx";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";
import { enforceExportEntitlement } from "@/lib/export-auth";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireUser();
    const entitlementResponse = await enforceExportEntitlement(user.workspaceId);
    if (entitlementResponse) return entitlementResponse;
    await enforceRateLimit(`export:workspace:${user.workspaceId}`, 20, 3600);
    const prisma = getPrisma();
    const data = await getWorkspaceData(user.workspaceId);
    const now = new Date();
    const ref = docRef("XLS", user.workspaceId);

    // Activity logs (latest 1000)
    const logs = await prisma.auditLog.findMany({
      where: { workspaceId: user.workspaceId },
      include: { user: { select: { email: true, name: true } } },
      orderBy: { createdAt: "desc" },
      take: 1000,
    });

    const avgReadiness = Math.round(data.metrics.evidenceAverage ?? 0);
    const highRiskCount = data.plots.filter((p) => p.deforestationRisk === "High").length;
    const evidenceReady = data.suppliers.filter((s) => s.evidence >= 80).length;
    const pendingReview = data.documents.filter((d) => d.status === "Needs review").length;

    const buffer = await buildExecutiveXlsx({
      workspaceName: user.workspaceName,
      reportTitle: "Workspace Data Export",
      ref,
      kpi: [
        { label: "Evidence Readiness", value: `${avgReadiness}%`, note: avgReadiness >= 80 ? "High" : avgReadiness >= 60 ? "Medium" : "Low" },
        { label: "Suppliers", value: data.suppliers.length, note: `${evidenceReady} evidence-ready` },
        { label: "Production Plots", value: data.plots.length, note: `${highRiskCount} high-risk` },
        { label: "Evidence Records", value: data.documents.length, note: `${pendingReview} pending review` },
      ],
      sheets: [
        {
          name: "Suppliers",
          headers: [
            "Supplier Name", "Country of Origin", "Commodity", "Status",
            "Deforestation Risk", "Risk Source", "Evidence Completeness (%)", "Date Added", "Last Updated",
          ],
          rows: data.suppliers.map((s) => [
            s.name, s.country, s.commodity,
            humanizeStatus(s.status), humanizeStatus(s.risk),
            "heuristic",
            s.evidence,
            formatDate(s.createdAt), formatDate(s.updatedAt),
          ]),
          colWidths: [28, 20, 18, 18, 22, 18, 24, 14, 14],
          riskCols: [4],       // "Deforestation Risk" column
          evidenceCols: [6],   // "Evidence Completeness (%)" column
        },
        {
          name: "Production Plots",
          headers: [
            "Supplier", "Plot Reference", "Crop",
            "Latitude", "Longitude", "Area (Hectares)",
            "Deforestation Risk", "Risk Source", "Evidence Status", "Date Added",
          ],
          rows: data.plots.map((p) => [
            p.supplier,
            p.id.slice(-8),
            p.crop,
            p.latitude, p.longitude, p.hectares,
            humanizeStatus(p.deforestationRisk),
            p.gfwSource === "gfw_api" ? "gfw_api" : p.gfwSource === "estimated" ? "estimated" : "not_checked",
            humanizeStatus(p.evidence),
            formatDate(p.createdAt),
          ]),
          colWidths: [24, 16, 14, 12, 12, 18, 22, 14, 22, 14],
          riskCols: [6],   // "Deforestation Risk", "Risk Source"
        },
        {
          name: "Evidence Documents",
          headers: [
            "Document Title", "Document Type", "Supplier",
            "Review Status", "AI Confidence (%)", "Date Submitted", "Last Updated",
          ],
          rows: data.documents.map((d) => [
            d.title, d.type, d.supplier,
            humanizeStatus(d.status),
            d.confidence ?? 0,
            formatDate(d.createdAt), formatDate(d.updatedAt),
          ]),
          colWidths: [40, 22, 24, 20, 22, 14, 14],
          evidenceCols: [4],  // "AI Confidence (%)"
        },
        {
          name: "Activity History",
          headers: ["Date & Time", "Event", "Performed By", "Area"],
          rows: logs.map((log) => [
            formatDateTime(log.createdAt),
            humanizeAction(log.action),
            log.user?.name
              ? `${log.user.name} (${log.user.email})`
              : (log.user?.email ?? "System"),
            log.entity
              ? log.entity.charAt(0).toUpperCase() + log.entity.slice(1).replace(/_/g, " ")
              : "System",
          ]),
          colWidths: [22, 32, 36, 20],
        },
      ],
      generatedAt: now,
    });

    return xlsxResponse(xlsxFilename("workspace-data"), buffer);
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return new Response("Workspace data export failed.", { status: 500 });
  }
}
