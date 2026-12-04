/**
 * Per-Report XLSX Export
 * Generates a branded multi-sheet spreadsheet for a specific report.
 */
import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { humanizeAction, humanizeStatus, confidenceLabel, docRef, formatDate, formatDateTime } from "@/lib/report-pdf";
import { buildXlsx, xlsxFilename, xlsxResponse } from "@/lib/report-xlsx";
import { requireUser } from "@/lib/session";
import { enforceExportEntitlement } from "@/lib/export-auth";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser();
    const entitlementResponse = await enforceExportEntitlement(user.workspaceId);
    if (entitlementResponse) return entitlementResponse;
    const { id } = await context.params;
    const prisma = getPrisma();

    const report = await prisma.report.findFirst({
      where: { id, workspaceId: user.workspaceId },
    });

    if (!report) return jsonError("Report not found.", 404);

    const now = new Date();
    const ref = docRef("XLS", user.workspaceId);

    const [suppliers, plots, documents, activity] = await Promise.all([
      prisma.supplier.findMany({
        where: { workspaceId: user.workspaceId },
        orderBy: { updatedAt: "desc" },
        take: 500,
        include: { _count: { select: { plots: true } } },
      }),
      prisma.plot.findMany({
        where: { workspaceId: user.workspaceId },
        include: { supplier: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 500,
      }),
      prisma.evidenceDocument.findMany({
        where: { workspaceId: user.workspaceId },
        include: { supplier: { select: { name: true } } },
        orderBy: { updatedAt: "desc" },
        take: 500,
      }),
      prisma.auditLog.findMany({
        where: { workspaceId: user.workspaceId },
        include: { user: { select: { email: true, name: true } } },
        orderBy: { createdAt: "desc" },
        take: 500,
      }),
    ]);

    const buffer = await buildXlsx(
      user.workspaceName,
      report.title,
      ref,
      [
        {
          name: "Suppliers",
          headers: [
            "Supplier Name", "Country of Origin", "Commodity", "Status",
            "Deforestation Risk", "Evidence Completeness (%)", "Date Added", "Last Updated",
          ],
          rows: suppliers.map((s) => [
            s.name, s.country, s.commodity,
            humanizeStatus(s.status), humanizeStatus(s.risk),
            s.evidencePct ?? 0,
            formatDate(s.createdAt), formatDate(s.updatedAt),
          ]),
          colWidths: [28, 20, 18, 18, 22, 24, 14, 14],
        },
        {
          name: "Production Plots",
          headers: [
            "Supplier", "Crop", "Latitude", "Longitude",
            "Area (Hectares)", "Deforestation Risk", "Evidence Status", "Date Added",
          ],
          rows: plots.map((p) => [
            p.supplier?.name ?? "—", p.crop,
            p.latitude, p.longitude, p.hectares,
            humanizeStatus(p.deforestationRisk),
            humanizeStatus(p.evidenceStatus ?? ""),
            formatDate(p.createdAt),
          ]),
          colWidths: [24, 14, 12, 12, 18, 22, 22, 14],
        },
        {
          name: "Evidence Documents",
          headers: [
            "Document Title", "Document Type", "Supplier",
            "Review Status", "AI Confidence (%)", "Date Submitted", "Last Updated",
          ],
          rows: documents.map((d) => [
            d.title, d.type, d.supplier?.name ?? "—",
            humanizeStatus(d.status),
            confidenceLabel(d.confidence),
            formatDate(d.createdAt), formatDate(d.updatedAt),
          ]),
          colWidths: [40, 22, 24, 20, 22, 14, 14],
        },
        {
          name: "Activity History",
          headers: ["Date & Time", "Activity", "Performed By", "Area", "Workspace"],
          rows: activity.map((log) => [
            formatDateTime(log.createdAt),
            humanizeAction(log.action),
            log.user?.name
              ? `${log.user.name} (${log.user.email})`
              : (log.user?.email ?? "System"),
            "Workspace",
            user.workspaceName,
          ]),
          colWidths: [20, 36, 30, 14, 20],
        },
      ],
      now,
    );

    // Record the export
    await prisma.exportRecord.create({
      data: { reportId: report.id, format: "xlsx", checksum: ref },
    }).catch(() => undefined); // best-effort

    return xlsxResponse(xlsxFilename(`report-${id.slice(-8)}`), buffer);
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Report XLSX export failed." }, { status: 500 });
  }
}
