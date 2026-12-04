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
    const logs = await prisma.auditLog.findMany({
      where: { workspaceId: user.workspaceId },
      include: { user: { select: { email: true, name: true } } },
      orderBy: { createdAt: "desc" },
      take: 5000,
    });
    const rows = logs.map((log) => ({
      "Date & Time": formatDateTime(log.createdAt),
      "Event": humanizeAction(log.action),
      "Performed By": log.user?.name ? `${log.user.name} (${log.user.email})` : (log.user?.email ?? "System"),
      "Record Type": log.entity
        ? log.entity.charAt(0).toUpperCase() + log.entity.slice(1).replace(/_/g, " ")
        : "System",
      "Additional Details": (() => {
        if (!log.metadata || typeof log.metadata !== "object") return "";
        const meta = log.metadata as Record<string, unknown>;
        // Never surface raw internal identifiers (CUID/UUID) in a customer export.
        const looksLikeInternalId = (value: string) =>
          /^c[a-z0-9]{20,}$/i.test(value) ||
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
        const parts: string[] = [];
        if (meta.target) {
          const target = String(meta.target);
          if (!looksLikeInternalId(target)) parts.push(target);
        }
        if (meta.role) parts.push(`Role: ${String(meta.role)}`);
        if (meta.model) parts.push(`Model: ${String(meta.model)}`);
        return parts.join(" · ");
      })(),
      "Workspace": user.workspaceName,
    }));
    const csv = toCsv(rows, [
      "Date & Time",
      "Event",
      "Performed By",
      "Record Type",
      "Additional Details",
      "Workspace",
    ]);
    return csvResponse(csvFilename("audit"), csv);
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return new Response("Audit export failed.", { status: 500 });
  }
}
