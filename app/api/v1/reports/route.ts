import { NextRequest, NextResponse } from "next/server";
import { authenticateApiToken } from "@/lib/api-token-auth";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateApiToken(request, ["reports:read"]);
    if (!auth.ok) return auth.response;

    const prisma = getPrisma();
    const reports = await prisma.report.findMany({
      where: { workspaceId: auth.context.workspaceId },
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
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Report API request failed." }, { status: 500 });
  }
}
