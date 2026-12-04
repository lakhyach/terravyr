import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { assertEntitlement, EntitlementError } from "@/lib/entitlements";
import { InfrastructureError } from "@/lib/env";
import { entitlementJson, infrastructureJson, jsonError, rethrowControlFlow } from "@/lib/http";
import { publishRealtime } from "@/lib/realtime";
import { hasWorkspaceRole, requireUser } from "@/lib/session";
import { invalidateWorkspaceDataCache } from "@/lib/workspace-data";

const supplierUpdateSchema = z
  .object({
    name: z.string().trim().min(2).optional(),
    country: z.string().trim().min(2).optional(),
    commodity: z.string().trim().min(2).optional(),
    region: z.string().trim().optional(),
    risk: z.string().trim().optional(),
    notes: z.string().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update the supplier.",
  });

export async function GET(_request: NextRequest, context: { params: Promise<{ supplierId: string }> }) {
  try {
    const user = await requireUser();
    const prisma = getPrisma();
    const params = await context.params;
    const supplier = await prisma.supplier.findFirst({
      where: { id: params.supplierId, workspaceId: user.workspaceId },
    });

    if (!supplier) return jsonError("Supplier not found.", 404);
    return NextResponse.json({ supplier });
  } catch (error) {
    rethrowControlFlow(error);
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Supplier lookup failed." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ supplierId: string }> }) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["analyst"])) return jsonError("Analyst access is required to edit suppliers.", 403);
    const prisma = getPrisma();
    await assertEntitlement(user.workspaceId, "supplier");

    const parsed = supplierUpdateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return jsonError(parsed.error.issues.map((issue) => issue.message).join(" "), 422);
    }

    const updateData: Record<string, string | null> = {};
    Object.entries(parsed.data).forEach(([key, value]) => {
      if (value !== undefined) {
        updateData[key] = value;
      }
    });

    const params = await context.params;
    const existingSupplier = await prisma.supplier.findFirst({
      where: { id: params.supplierId, workspaceId: user.workspaceId },
    });

    if (!existingSupplier) {
      return jsonError("Supplier not found.", 404);
    }

    const [supplier] = await withDatabaseRetry(() =>
      prisma.$transaction([
        prisma.supplier.update({
          where: { id: existingSupplier.id },
          data: updateData,
        }),
        prisma.auditLog.create({
          data: {
            workspaceId: user.workspaceId,
            userId: user.id,
            action: "supplier.updated",
            entity: "supplier",
            metadata: { target: existingSupplier.id, updates: updateData },
          },
        }),
      ]),
      { label: "supplier-update" },
    );

    // Invalidate cache before publishing so live refreshes fetch fresh data.
    await invalidateWorkspaceDataCache(user.workspaceId);

    await publishRealtime({
      workspaceId: user.workspaceId,
      type: "supplier.updated",
      payload: { supplierId: supplier.id, updates: updateData },
      occurredAt: new Date().toISOString(),
    });

    return NextResponse.json({ supplier });
  } catch (error) {
    rethrowControlFlow(error);
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    if (error instanceof EntitlementError) return entitlementJson(error);
    console.error(error);
    return NextResponse.json({ error: "Supplier update failed." }, { status: 500 });
  }
}
