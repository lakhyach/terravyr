import { NextRequest, NextResponse } from "next/server";
import { authenticateApiToken } from "@/lib/api-token-auth";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateApiToken(request, ["plots:read"]);
    if (!auth.ok) return auth.response;

    const prisma = getPrisma();
    const plots = await prisma.plot.findMany({
      where: { workspaceId: auth.context.workspaceId },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        supplierId: true,
        externalId: true,
        crop: true,
        latitude: true,
        longitude: true,
        hectares: true,
        deforestationRisk: true,
        evidenceStatus: true,
        createdAt: true,
        updatedAt: true,
        supplier: {
          select: {
            id: true,
            name: true,
            country: true,
            commodity: true,
          },
        },
      },
    });

    return NextResponse.json({
      plots: plots.map((plot) => ({
        ...plot,
        createdAt: plot.createdAt.toISOString(),
        updatedAt: plot.updatedAt.toISOString(),
      })),
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Plot API request failed." }, { status: 500 });
  }
}
