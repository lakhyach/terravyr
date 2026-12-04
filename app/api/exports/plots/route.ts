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
    const plots = await prisma.plot.findMany({
      where: { workspaceId: user.workspaceId },
      include: { supplier: { select: { name: true } } },
      orderBy: { updatedAt: "desc" },
    });
    const rows = plots.map((p) => ({
      "Supplier": p.supplier.name,
      "Plot Reference": p.externalId ?? "—",
      "Crop": p.crop,
      "Latitude": p.latitude,
      "Longitude": p.longitude,
      "Area (Hectares)": p.hectares,
      "Deforestation Risk": humanizeStatus(p.deforestationRisk),
      "Evidence Status": humanizeStatus(p.evidenceStatus),
      "Date Added": p.createdAt.toISOString().slice(0, 10),
      "Last Updated": p.updatedAt.toISOString().slice(0, 10),
      "Workspace": user.workspaceName,
    }));
    const csv = toCsv(rows, [
      "Supplier",
      "Plot Reference",
      "Crop",
      "Latitude",
      "Longitude",
      "Area (Hectares)",
      "Deforestation Risk",
      "Evidence Status",
      "Date Added",
      "Last Updated",
      "Workspace",
    ]);
    return csvResponse(csvFilename("plots"), csv);
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return new Response("Plot export failed.", { status: 500 });
  }
}
