import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { requireUser } from "@/lib/session";
import { enforceExportEntitlement } from "@/lib/export-auth";

export const runtime = "nodejs";

const complianceExportSchema = z.object({
  format: z.enum(["eudr_dds", "traces", "compliance_package", "csv_suppliers", "csv_plots", "csv_evidence"]),
  reportId: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const entitlementResponse = await enforceExportEntitlement(user.workspaceId);
    if (entitlementResponse) return entitlementResponse;
    const parsed = complianceExportSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError("Format is required.", 422);

    const prisma = getPrisma();
    const [workspace, suppliers, plots, documents, reports] = await Promise.all([
      prisma.workspace.findUniqueOrThrow({ where: { id: user.workspaceId } }),
      prisma.supplier.findMany({ where: { workspaceId: user.workspaceId }, orderBy: { updatedAt: "desc" } }),
      prisma.plot.findMany({ where: { workspaceId: user.workspaceId }, include: { supplier: { select: { name: true, country: true } } } }),
      prisma.evidenceDocument.findMany({ where: { workspaceId: user.workspaceId }, include: { supplier: { select: { name: true } } } }),
      prisma.report.findMany({ where: { workspaceId: user.workspaceId }, orderBy: { createdAt: "desc" }, take: 25 }),
    ]);

    const payload = buildCompliancePayload(parsed.data.format, workspace, suppliers, plots, documents, reports);

    const report = await prisma.report.create({
      data: {
        workspaceId: user.workspaceId,
        title: `${parsed.data.format.toUpperCase()} export ${new Date().toISOString().slice(0, 10)}`,
        type: parsed.data.format,
        status: "generated",
        payload: payload as unknown as object,
      },
    });
    await prisma.complianceExport.create({
      data: {
        workspaceId: user.workspaceId,
        format: parsed.data.format,
        reportId: report.id,
        payload: payload as unknown as object,
      },
    });
    await prisma.usageEvent.create({
      data: { workspaceId: user.workspaceId, category: "export", units: 1, metadata: { reportId: report.id, format: parsed.data.format } },
    });
    await prisma.auditLog.create({
      data: {
        workspaceId: user.workspaceId,
        userId: user.id,
        action: `compliance.${parsed.data.format}.exported`,
        entity: "report",
        metadata: { reportId: report.id, format: parsed.data.format },
      },
    });

    return NextResponse.json({ reportId: report.id, format: parsed.data.format, generatedAt: report.createdAt.toISOString(), payload });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Compliance export failed." }, { status: 500 });
  }
}

type Workspace = { name: string; region: string; primaryCrop: string };
type SupplierRecord = { id: string; name: string; country: string; commodity: string; risk: string; evidencePct: number };
type PlotRecord = { id: string; supplierId: string; externalId: string | null; crop: string; latitude: number; longitude: number; hectares: number; deforestationRisk: string; evidenceStatus: string; supplier: { name: string; country: string } };
type DocumentRecord = { id: string; title: string; type: string; status: string; confidence: number; createdAt: Date; supplier: { name: string } | null };
type ReportRecord = { id: string; title: string; type: string; status: string; createdAt: Date };

function buildCompliancePayload(
  format: string,
  workspace: Workspace,
  suppliers: SupplierRecord[],
  plots: PlotRecord[],
  documents: DocumentRecord[],
  reports: ReportRecord[],
) {
  const generatedAt = new Date().toISOString();
  const operator = { name: workspace.name, region: workspace.region, primaryCrop: workspace.primaryCrop };

  if (format === "eudr_dds") {
    return {
      format,
      generatedAt,
      operator,
      dueDiligenceStatement: {
        operatorName: workspace.name,
        operatorCountry: workspace.region,
        primaryCommodity: workspace.primaryCrop,
        productDescription: workspace.primaryCrop,
        countryOfProduction: [...new Set(plots.map((p) => p.supplier.country))],
        geoLocationOfProduction: plots.map((p) => ({ latitude: p.latitude, longitude: p.longitude, supplier: p.supplier.name })),
        riskAssessment: suppliers.map((s) => ({ supplier: s.name, risk: s.risk, evidencePct: s.evidencePct })),
        supportingEvidence: documents.map((d) => ({ id: d.id, title: d.title, type: d.type, supplier: d.supplier?.name })),
      },
      regulatoryReference: "EUDR 2023/1115 Article 9 due diligence statement.",
    };
  }

  if (format === "traces") {
    return {
      format,
      generatedAt,
      operator,
      consignment: suppliers.map((s) => ({
        supplier: s.name,
        country: s.country,
        commodity: s.commodity,
        plots: plots.filter((p) => p.supplierId === s.id).map((p) => ({
          plotId: p.externalId ?? p.id,
          crop: p.crop,
          latitude: p.latitude,
          longitude: p.longitude,
          hectares: p.hectares,
        })),
        risk: s.risk,
        evidencePct: s.evidencePct,
      })),
      regulatoryReference: "EU TRACES — common health entry document for plants/plant products.",
    };
  }

  if (format === "compliance_package") {
    return {
      format,
      generatedAt,
      operator,
      suppliers,
      plots: plots.map((p) => ({
        id: p.id,
        supplier: p.supplier.name,
        country: p.supplier.country,
        crop: p.crop,
        latitude: p.latitude,
        longitude: p.longitude,
        hectares: p.hectares,
        deforestationRisk: p.deforestationRisk,
        evidenceStatus: p.evidenceStatus,
      })),
      documents: documents.map((d) => ({
        id: d.id,
        title: d.title,
        type: d.type,
        status: d.status,
        confidence: d.confidence,
        supplier: d.supplier?.name,
      })),
      auditPacks: reports.map((r) => ({ id: r.id, title: r.title, type: r.type, status: r.status, createdAt: r.createdAt.toISOString() })),
    };
  }

  return { format, generatedAt, message: "Use /api/exports/suppliers, /plots, or /evidence for the CSV variant of this format." };
}

export async function GET() {
  try {
    const user = await requireUser();
    const entitlementResponse = await enforceExportEntitlement(user.workspaceId);
    if (entitlementResponse) return entitlementResponse;
    const prisma = getPrisma();
    const exports = await prisma.complianceExport.findMany({
      where: { workspaceId: user.workspaceId },
      orderBy: { generatedAt: "desc" },
      take: 50,
    });
    return NextResponse.json({
      exports: exports.map((e) => ({
        id: e.id,
        format: e.format,
        reportId: e.reportId,
        generatedAt: e.generatedAt.toISOString(),
      })),
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Compliance export listing failed." }, { status: 500 });
  }
}
