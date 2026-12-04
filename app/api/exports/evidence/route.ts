import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { csvFilename, csvResponse, toCsv } from "@/lib/export-csv";
import { infrastructureJson } from "@/lib/http";
import { confidenceLabel, humanizeStatus } from "@/lib/report-pdf";
import { requireUser } from "@/lib/session";
import { enforceExportEntitlement } from "@/lib/export-auth";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireUser();
    const entitlementResponse = await enforceExportEntitlement(user.workspaceId);
    if (entitlementResponse) return entitlementResponse;
    const prisma = getPrisma();
    const documents = await prisma.evidenceDocument.findMany({
      where: { workspaceId: user.workspaceId },
      include: { supplier: { select: { name: true } } },
      orderBy: { updatedAt: "desc" },
    });
    const rows = documents.map((d) => ({
      "Document Title": d.title,
      "Document Type": d.type,
      "Supplier": d.supplier?.name ?? "—",
      "Review Status": humanizeStatus(d.status),
      "AI Confidence": confidenceLabel(d.confidence),
      "Date Submitted": d.createdAt.toISOString().slice(0, 10),
      "Last Updated": d.updatedAt.toISOString().slice(0, 10),
      "Workspace": user.workspaceName,
    }));
    const csv = toCsv(rows, [
      "Document Title",
      "Document Type",
      "Supplier",
      "Review Status",
      "AI Confidence",
      "Date Submitted",
      "Last Updated",
      "Workspace",
    ]);
    return csvResponse(csvFilename("evidence"), csv);
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return new Response("Evidence export failed.", { status: 500 });
  }
}
