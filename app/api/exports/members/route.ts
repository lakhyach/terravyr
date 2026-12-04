import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { csvFilename, csvResponse, toCsv } from "@/lib/export-csv";
import { infrastructureJson } from "@/lib/http";
import { humanizeRole } from "@/lib/report-pdf";
import { requireUser } from "@/lib/session";
import { enforceExportEntitlement } from "@/lib/export-auth";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireUser();
    const entitlementResponse = await enforceExportEntitlement(user.workspaceId);
    if (entitlementResponse) return entitlementResponse;
    const prisma = getPrisma();
    const members = await prisma.membership.findMany({
      where: { workspaceId: user.workspaceId },
      include: { user: { select: { email: true, name: true, emailVerified: true } } },
      orderBy: { id: "asc" },
    });
    const rows = members.map((m) => ({
      "Name": m.user.name ?? "—",
      "Email Address": m.user.email,
      "Role": humanizeRole(m.role),
      "Email Verified": m.user.emailVerified ? "Yes" : "No",
      "Workspace": user.workspaceName,
    }));
    const csv = toCsv(rows, ["Name", "Email Address", "Role", "Email Verified", "Workspace"]);
    return csvResponse(csvFilename("members"), csv);
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return new Response("Member export failed.", { status: 500 });
  }
}
