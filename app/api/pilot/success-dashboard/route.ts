import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson } from "@/lib/http";
import { requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireUser();
    const prisma = getPrisma();
    const since = startOfMonth();
    const [
      data,
      evidenceUploaded,
      reportsGenerated,
      auditPacksGenerated,
      reviewPackets,
      submittedReviews,
      usageEvents,
      recentActivity,
    ] = await Promise.all([
      getWorkspaceData(user.workspaceId),
      prisma.evidenceDocument.count({ where: { workspaceId: user.workspaceId } }),
      prisma.report.count({ where: { workspaceId: user.workspaceId } }),
      prisma.report.count({ where: { workspaceId: user.workspaceId, type: "workspace_audit_pack" } }),
      prisma.reviewPacket.count({ where: { workspaceId: user.workspaceId } }),
      prisma.reviewPacket.count({ where: { workspaceId: user.workspaceId, reviewStatus: "submitted" } }),
      prisma.usageEvent.groupBy({
        by: ["category"],
        where: {
          workspaceId: user.workspaceId,
          createdAt: { gte: since },
        },
        _sum: { units: true },
      }),
      prisma.auditLog.count({
        where: {
          workspaceId: user.workspaceId,
          createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        },
      }),
    ]);

    const usage = usageEvents.reduce<Record<string, number>>((acc, event) => {
      acc[event.category] = event._sum.units || 0;
      return acc;
    }, {});

    return NextResponse.json({
      workspace: {
        id: user.workspaceId,
        name: user.workspaceName,
        commodity: user.workspaceCommodity,
        region: user.workspaceRegion,
      },
      period: {
        start: since.toISOString(),
        checkedAt: new Date().toISOString(),
      },
      metrics: {
        suppliersOnboarded: data.metrics.supplierCount,
        plotsOnboarded: data.metrics.plotCount,
        evidenceUploaded,
        reportsGenerated,
        auditPacksGenerated,
        complianceReadiness: data.metrics.evidenceAverage,
        buyerAuditorReviewPackets: reviewPackets,
        reviewPacketsSubmitted: submittedReviews,
        apiCallsThisMonth: usage.api_call || 0,
        exportsThisMonth: usage.export || 0,
        aiCreditsThisMonth: usage.ai_credit || 0,
        activeWorkflowEvents7d: recentActivity,
      },
      valueSignals: {
        mappedHectares: data.metrics.mappedHectares,
        estimatedManualHoursAvoided: estimateManualHoursAvoided({
          suppliers: data.metrics.supplierCount,
          plots: data.metrics.plotCount,
          documents: evidenceUploaded,
          reports: auditPacksGenerated,
          reviews: submittedReviews,
        }),
        renewalHooks: [
          "Supplier records become the operating source of truth.",
          "Evidence and audit packs are reusable across buyers and auditors.",
          "APIs and review packets create downstream workflow dependency.",
        ],
      },
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Pilot success dashboard failed." }, { status: 500 });
  }
}

function startOfMonth() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

function estimateManualHoursAvoided({
  suppliers,
  plots,
  documents,
  reports,
  reviews,
}: {
  suppliers: number;
  plots: number;
  documents: number;
  reports: number;
  reviews: number;
}) {
  return Math.round(suppliers * 0.15 + plots * 0.1 + documents * 0.5 + reports * 3 + reviews * 1.5);
}
