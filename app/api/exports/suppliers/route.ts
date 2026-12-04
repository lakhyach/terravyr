import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { csvFilename, csvResponse, toCsv } from "@/lib/export-csv";
import { infrastructureJson } from "@/lib/http";
import { humanizeStatus } from "@/lib/report-pdf";
import { requireUser } from "@/lib/session";
import { enforceExportEntitlement } from "@/lib/export-auth";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireUser();
    const entitlementResponse = await enforceExportEntitlement(user.workspaceId);
    if (entitlementResponse) return entitlementResponse;
    const prisma = getPrisma();
    const suppliers = await prisma.supplier.findMany({
      where: { workspaceId: user.workspaceId },
      orderBy: { updatedAt: "desc" },
    });
    const rows = suppliers.map((s) => ({
      "Supplier Name": s.name,
      "Country of Origin": s.country,
      "Commodity": s.commodity,
      "Status": humanizeStatus(s.status),
      "Deforestation Risk": humanizeStatus(s.risk),
      "Evidence Completeness (%)": s.evidencePct,
      "Date Added": s.createdAt.toISOString().slice(0, 10),
      "Last Updated": s.updatedAt.toISOString().slice(0, 10),
      "Workspace": user.workspaceName,
    }));
    const csv = toCsv(rows, [
      "Supplier Name",
      "Country of Origin",
      "Commodity",
      "Status",
      "Deforestation Risk",
      "Evidence Completeness (%)",
      "Date Added",
      "Last Updated",
      "Workspace",
    ]);
    return csvResponse(csvFilename("suppliers"), csv);
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return new Response("Supplier export failed.", { status: 500 });
  }
}
