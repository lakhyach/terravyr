import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { assertEntitlement, EntitlementError } from "@/lib/entitlements";
import { InfrastructureError } from "@/lib/env";
import { entitlementJson, infrastructureJson, jsonError } from "@/lib/http";
import { publishRealtime } from "@/lib/realtime";
import { hasWorkspaceRole, requireUser } from "@/lib/session";

const plotSchema = z.object({
  supplierId: z.string().min(1),
  crop: z.string().trim().min(2),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  hectares: z.coerce.number().positive(),
  deforestationRisk: z.string().trim().min(2).default("Unassessed"),
  evidenceStatus: z.string().trim().min(2).default("Boundary review"),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["analyst"])) return jsonError("Analyst access is required to create plots.", 403);
    const parsed = plotSchema.safeParse(await request.json());

    if (!parsed.success) {
      return jsonError("Supplier, crop, latitude, longitude, and hectares are required.", 422);
    }

    const prisma = getPrisma();
    await assertEntitlement(user.workspaceId, "plot");
    const supplier = await prisma.supplier.findFirst({
      where: {
        id: parsed.data.supplierId,
        workspaceId: user.workspaceId,
      },
      select: { id: true, name: true },
    });

    if (!supplier) return jsonError("Supplier not found in this workspace.", 404);

    const plotId = crypto.randomUUID();
    const [plot] = await withDatabaseRetry(() =>
      prisma.$transaction([
        prisma.plot.create({
          data: {
            id: plotId,
            workspaceId: user.workspaceId,
            supplierId: supplier.id,
            crop: parsed.data.crop,
            latitude: parsed.data.latitude,
            longitude: parsed.data.longitude,
            hectares: parsed.data.hectares,
            deforestationRisk: parsed.data.deforestationRisk,
            evidenceStatus: parsed.data.evidenceStatus,
          },
        }),
        prisma.auditLog.create({
          data: {
            workspaceId: user.workspaceId,
            userId: user.id,
            action: "plot.created",
            entity: "plot",
            metadata: { target: supplier.name, plotId },
          },
        }),
      ]),
      { label: "plot-create" },
    );

    await publishRealtime({
      workspaceId: user.workspaceId,
      type: "plot.created",
      payload: { plotId: plot.id, supplierId: supplier.id, supplierName: supplier.name, crop: parsed.data.crop, hectares: parsed.data.hectares },
      occurredAt: new Date().toISOString(),
    });

    return NextResponse.json({ plot }, { status: 201 });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    if (error instanceof EntitlementError) return entitlementJson(error);
    throw error;
  }
}
