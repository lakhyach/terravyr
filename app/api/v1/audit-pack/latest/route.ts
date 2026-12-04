import { NextRequest, NextResponse } from "next/server";
import { authenticateApiToken } from "@/lib/api-token-auth";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson } from "@/lib/http";
import { getWorkspaceData } from "@/lib/workspace-data";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateApiToken(request, ["reports:read"]);
    if (!auth.ok) return auth.response;

    const prisma = getPrisma();
    const report = await prisma.report.findFirst({
      where: {
        workspaceId: auth.context.workspaceId,
        type: "workspace_audit_pack",
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        type: true,
        status: true,
        payload: true,
        createdAt: true,
      },
    });

    if (!report) {
      return NextResponse.json({ error: "No audit pack has been generated for this workspace." }, { status: 404 });
    }

    const workspace = await prisma.workspace.findUnique({
      where: { id: auth.context.workspaceId },
      select: {
        id: true,
        name: true,
        primaryCrop: true,
        region: true,
      },
    });
    const data = await getWorkspaceData(auth.context.workspaceId);

    return NextResponse.json({
      reportId: report.id,
      title: report.title,
      type: report.type,
      status: report.status,
      generatedAt: report.createdAt.toISOString(),
      payload: report.payload,
      workspace: {
        id: workspace?.id || auth.context.workspaceId,
        name: workspace?.name || "Terravyr workspace",
        commodity: workspace?.primaryCrop || "Unknown",
        region: workspace?.region || "Unknown",
        readiness: data.metrics.evidenceAverage,
      },
      suppliers: data.suppliers,
      plots: data.plots,
      documents: data.documents,
      activity: data.activity,
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Latest audit pack API request failed." }, { status: 500 });
  }
}
