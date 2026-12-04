import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { csvFilename, csvResponse, toCsv } from "@/lib/export-csv";
import { infrastructureJson } from "@/lib/http";
import { formatDateTime, humanizeAction } from "@/lib/report-pdf";
import { requireUser } from "@/lib/session";
import { enforceExportEntitlement } from "@/lib/export-auth";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireUser();
    const entitlementResponse = await enforceExportEntitlement(user.workspaceId);
    if (entitlementResponse) return entitlementResponse;
    const prisma = getPrisma();
    const activity = await prisma.auditLog.findMany({
      where: { workspaceId: user.workspaceId },
      include: { user: { select: { email: true, name: true } } },
      orderBy: { createdAt: "desc" },
      take: 2000,
    });
    const rows = activity.map((log) => ({
      "Date & Time": formatDateTime(log.createdAt),
      "Activity": humanizeAction(log.action),
      "Performed By": log.user?.name ? `${log.user.name} (${log.user.email})` : (log.user?.email ?? "System"),
      "Area": log.entity
        ? log.entity.charAt(0).toUpperCase() + log.entity.slice(1).replace(/_/g, " ")
        : "System",
      "Workspace": user.workspaceName,
    }));
    const csv = toCsv(rows, ["Date & Time", "Activity", "Performed By", "Area", "Workspace"]);
    return csvResponse(csvFilename("activity"), csv);
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return new Response("Activity export failed.", { status: 500 });
  }
}
