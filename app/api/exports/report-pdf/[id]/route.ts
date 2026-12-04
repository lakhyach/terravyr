/**
 * Per-Report PDF Export
 * Generates a branded compliance PDF for a specific report stored in the workspace.
 */
import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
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
import { enforceExportEntitlement } from "@/lib/export-auth";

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
    const ref = docRef("RPT", user.workspaceId);

    // Fetch workspace data to build meaningful report content
    const [suppliers, plots, documents, activity] = await Promise.all([
      prisma.supplier.findMany({
        where: { workspaceId: user.workspaceId },
        orderBy: { updatedAt: "desc" },
        take: 100,
        include: { _count: { select: { plots: true } } },
      }),
      prisma.plot.findMany({
        where: { workspaceId: user.workspaceId },
        include: { supplier: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      prisma.evidenceDocument.findMany({
        where: { workspaceId: user.workspaceId },
        include: { supplier: { select: { name: true } } },
        orderBy: { updatedAt: "desc" },
        take: 200,
      }),
      prisma.auditLog.findMany({
        where: { workspaceId: user.workspaceId },
        include: { user: { select: { email: true, name: true } } },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
    ]);

    const avgReadiness =
      suppliers.length > 0
        ? Math.round(suppliers.reduce((s, sup) => s + (sup.evidencePct ?? 0), 0) / suppliers.length)
        : 0;

    const payload = {
      supplierCount: suppliers.length,
      plotCount: plots.length,
      evidenceCount: documents.length,
      readiness: avgReadiness,
    };

    const pdf = new TerravyrPDF({
      title: report.title,
      subtitle: `${user.workspaceName} — Report Export`,
      workspaceName: user.workspaceName,
      classification: "Confidential",
      docRef: ref,
      generatedAt: now,
    });

    // Cover page
    pdf.addCoverPage();

    // Summary
    pdf
      .addPage()
      .sectionHeading("Report Summary")
      .spacer(8);

    pdf.paragraph(
      `This document is a generated export of report "${report.title}" produced by the ` +
      `Terravyr platform for workspace ${user.workspaceName} on ${formatDate(now)}.`,
    );

    pdf.spacer(8);
    pdf.metricRow([
      { label: "Suppliers", value: suppliers.length, note: "Active records" },
      { label: "Production Plots", value: plots.length, note: "Mapped land areas" },
      { label: "Evidence Records", value: documents.length, note: "Submitted documents" },
      { label: "Evidence Readiness", value: `${avgReadiness}%`, note: "Average completion" },
    ]);

    // Supplier table
    if (suppliers.length > 0) {
      pdf
        .addPage()
        .sectionHeading("Supplier Register");
      pdf.table(
        ["Supplier Name", "Country", "Commodity", "Status", "Risk", "Evidence (%)"],
        suppliers.slice(0, 50).map((s) => [
          s.name, s.country, s.commodity,
          humanizeStatus(s.status), humanizeStatus(s.risk), `${s.evidencePct ?? 0}%`,
        ]),
        { colWidths: [120, 75, 75, 80, 75, 74] },
      );
    }

    // Plot table
    if (plots.length > 0) {
      pdf
        .addPage()
        .sectionHeading("Production Plot Register");
      pdf.table(
        ["Supplier", "Crop", "Latitude", "Longitude", "Hectares", "Risk", "Evidence Status"],
        plots.slice(0, 50).map((p) => [
          p.supplier?.name ?? "—", p.crop,
          p.latitude.toFixed(4), p.longitude.toFixed(4),
          `${p.hectares} ha`, humanizeStatus(p.deforestationRisk),
          humanizeStatus(p.evidenceStatus),
        ]),
        { colWidths: [100, 60, 65, 65, 65, 70, 74] },
      );
    }

    // Evidence table
    if (documents.length > 0) {
      pdf
        .addPage()
        .sectionHeading("Evidence Document Index");
      pdf.table(
        ["Document Title", "Type", "Supplier", "Status", "AI Confidence"],
        documents.slice(0, 50).map((d) => [
          d.title.length > 40 ? d.title.slice(0, 37) + "..." : d.title,
          d.type, d.supplier?.name ?? "—", humanizeStatus(d.status),
          confidenceLabel(d.confidence),
        ]),
        { colWidths: [155, 75, 85, 90, 94] },
      );
    }

    // Activity
    if (activity.length > 0) {
      pdf
        .addPage()
        .sectionHeading("Recent Activity");
      pdf.table(
        ["Date", "Event", "Performed By"],
        activity.map((a) => [
          formatDate(a.createdAt),
          humanizeAction(a.action),
          a.user?.name ? `${a.user.name} (${a.user.email})` : (a.user?.email ?? "System"),
        ]),
        { colWidths: [90, 220, 189] },
      );
    }

    // Authenticity block
    pdf
      .addPage()
      .sectionHeading("Document Authenticity")
      .spacer(8)
      .paragraph(
        "This document was generated by the Terravyr platform. The verification hash confirms " +
        "the integrity of the export at the time of generation.",
      )
      .spacer(8)
      .authenticityBlock(verificationHash(JSON.stringify(payload) + ref));

    pdf.spacer(16);
    pdf.label("Document Reference", ref);
    pdf.label("Workspace", user.workspaceName);
    pdf.label("Generated by", "Terravyr Platform · terravyr.com");
    pdf.label("Classification", "Confidential");

    // Record the export
    await prisma.exportRecord.create({
      data: { reportId: report.id, format: "pdf", checksum: ref },
    }).catch(() => undefined); // best-effort

    const buffer = await pdf.build();
    return pdfResponse(pdfFilename(`report-${id.slice(-8)}`), buffer);
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error("[report-pdf]", error);
    return NextResponse.json({ error: "Report PDF export failed." }, { status: 500 });
  }
}
