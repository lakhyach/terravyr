import { NextRequest, NextResponse } from "next/server";
import { authenticateApiToken } from "@/lib/api-token-auth";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateApiToken(request, ["evidence:read"]);
    if (!auth.ok) return auth.response;

    const prisma = getPrisma();
    const documents = await prisma.evidenceDocument.findMany({
      where: { workspaceId: auth.context.workspaceId },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        supplierId: true,
        title: true,
        type: true,
        status: true,
        confidence: true,
        extraction: true,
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
      documents: documents.map((document) => ({
        ...document,
        createdAt: document.createdAt.toISOString(),
        updatedAt: document.updatedAt.toISOString(),
      })),
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Evidence API request failed." }, { status: 500 });
  }
}
