/**
 * Session-based Reports listing endpoint.
 * Returns all reports generated for the authenticated user's workspace.
 */
import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, rethrowControlFlow } from "@/lib/http";
import { requireUser } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser();
    const prisma = getPrisma();
    const reports = await prisma.report.findMany({
      where: { workspaceId: user.workspaceId },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        title: true,
        type: true,
        status: true,
        payload: true,
        createdAt: true,
        exports: {
          select: {
            id: true,
            format: true,
            checksum: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    return NextResponse.json({
      reports: reports.map((report) => ({
        ...report,
        createdAt: report.createdAt.toISOString(),
        exports: report.exports.map((record) => ({
          ...record,
          createdAt: record.createdAt.toISOString(),
        })),
      })),
    });
  } catch (error) {
    rethrowControlFlow(error);
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    return NextResponse.json({ error: "Reports listing failed." }, { status: 500 });
  }
}
