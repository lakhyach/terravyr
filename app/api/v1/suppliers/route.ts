import { NextRequest, NextResponse } from "next/server";
import { authenticateApiToken } from "@/lib/api-token-auth";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateApiToken(request, ["suppliers:read"]);
    if (!auth.ok) return auth.response;

    const prisma = getPrisma();
    const suppliers = await prisma.supplier.findMany({
      where: { workspaceId: auth.context.workspaceId },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        name: true,
        country: true,
        commodity: true,
        status: true,
        risk: true,
        evidencePct: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      suppliers: suppliers.map((supplier) => ({
        ...supplier,
        createdAt: supplier.createdAt.toISOString(),
        updatedAt: supplier.updatedAt.toISOString(),
      })),
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Supplier API request failed." }, { status: 500 });
  }
}
