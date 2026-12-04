import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { sha256 } from "@/lib/lifecycle-email";
import { publishRealtime } from "@/lib/realtime";

export const runtime = "nodejs";

const supplierResponseSchema = z.object({
  supplier: z.string().trim().min(1).max(160),
  hectares: z.coerce.number().min(0).optional(),
  deforestationFree: z.coerce.boolean().optional(),
  evidenceLinks: z.array(z.string().url()).max(20).optional(),
  notes: z.string().max(4000).optional(),
});

type RouteContext = { params: Promise<{ token: string }> };

type PortalRequest = {
  id: string;
  workspaceId: string;
  supplierName: string;
  supplierEmail: string;
  recipientName: string | null;
  expiresAt: Date;
  status: string;
  payload: unknown;
};

async function findActivePortalRequest(token: string): Promise<PortalRequest | null> {
  const prisma = getPrisma();
  const tokenHash = await sha256(token);
  const request = await prisma.supplierPortalRequest.findUnique({
    where: { tokenHash },
  });
  if (!request || request.status !== "pending" || request.expiresAt < new Date()) return null;
  return request as unknown as PortalRequest;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { token } = await context.params;
    const request = await findActivePortalRequest(token);
    if (!request) return jsonError("Supplier portal link is invalid or expired.", 404);
    return NextResponse.json({
      portal: {
        id: request.id,
        supplierName: request.supplierName,
        supplierEmail: request.supplierEmail,
        recipientName: request.recipientName,
        expiresAt: request.expiresAt.toISOString(),
        payload: (request.payload as Record<string, unknown> | null) ?? {},
      },
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Portal load failed." }, { status: 500 });
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { token } = await context.params;
    const portal = await findActivePortalRequest(token);
    if (!portal) return jsonError("Supplier portal link is invalid or expired.", 404);
    const parsed = supplierResponseSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError("A supplier name is required.", 422);

    const prisma = getPrisma();
    await withDatabaseRetry(() =>
      prisma.supplierPortalRequest.update({
        where: { id: portal.id },
        data: {
          status: "submitted",
          respondedAt: new Date(),
          responsePayload: parsed.data as unknown as object,
        },
      }),
    );
    await prisma.auditLog.create({
      data: {
        workspaceId: portal.workspaceId,
        action: "supplier_portal.responded",
        entity: "supplier_portal_request",
        metadata: { portalId: portal.id, supplier: parsed.data.supplier },
      },
    });

    await publishRealtime({
      workspaceId: portal.workspaceId,
      type: "supplier_portal.responded",
      payload: { portalId: portal.id, supplierName: portal.supplierName, supplier: parsed.data.supplier },
      occurredAt: new Date().toISOString(),
    });

    return NextResponse.json({ status: "received" });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Supplier response could not be recorded." }, { status: 500 });
  }
}
