import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { assertEntitlement, EntitlementError } from "@/lib/entitlements";
import { InfrastructureError } from "@/lib/env";
import { entitlementJson, infrastructureJson, jsonError } from "@/lib/http";
import { publishRealtime } from "@/lib/realtime";
import { hasWorkspaceRole, requireUser } from "@/lib/session";
import { invalidateWorkspaceDataCache } from "@/lib/workspace-data";
import { findPotentialDuplicateSuppliers } from "@/lib/evidence-lifecycle";

const supplierSchema = z.object({
  name: z.string().trim().min(2),
  country: z.string().trim().min(2),
  commodity: z.string().trim().min(2),
});

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    const prisma = getPrisma();

    const url = new URL(request.url);
    const rawLimit = Number.parseInt(url.searchParams.get("limit") ?? "", 10);
    // Default to a bounded page; hard cap at 500 to prevent unbounded scans.
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 500) : 200;
    const cursor = url.searchParams.get("cursor");

    const suppliers = await prisma.supplier.findMany({
      where: { workspaceId: user.workspaceId },
      orderBy: { updatedAt: "desc" },
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    const hasMore = suppliers.length > limit;
    const page = hasMore ? suppliers.slice(0, limit) : suppliers;
    const nextCursor = hasMore ? page[page.length - 1]?.id ?? null : null;

    return NextResponse.json({ suppliers: page, nextCursor });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    throw error;
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["analyst"])) return jsonError("Analyst access is required to create suppliers.", 403);
    const parsed = supplierSchema.safeParse(await request.json());

    if (!parsed.success) {
      return jsonError("Supplier name, country, and commodity are required.", 422);
    }

    const prisma = getPrisma();
    await assertEntitlement(user.workspaceId, "supplier");

    // Smart duplicate detection (11.8) — warn if similar supplier exists
    const potentialDuplicates = await findPotentialDuplicateSuppliers(user.workspaceId, {
      name: parsed.data.name,
      country: parsed.data.country,
      commodity: parsed.data.commodity,
    });
    if (potentialDuplicates.length > 0) {
      return NextResponse.json(
        {
          warning: "possible_duplicate",
          message: `A similar supplier may already exist. Review before adding.`,
          similarSuppliers: potentialDuplicates.slice(0, 3),
        },
        { status: 409 },
      );
    }

    const [supplier] = await withDatabaseRetry(() =>
      prisma.$transaction([
        prisma.supplier.create({
          data: {
            workspaceId: user.workspaceId,
            name: parsed.data.name,
            country: parsed.data.country,
            commodity: parsed.data.commodity,
            risk: "Unassessed",
            status: "INVITED",
            evidencePct: 0,
          },
        }),
        prisma.auditLog.create({
          data: {
            workspaceId: user.workspaceId,
            userId: user.id,
            action: "supplier.created",
            entity: "supplier",
            metadata: { target: parsed.data.name },
          },
        }),
      ]),
      { label: "supplier-create" },
    );

    // Invalidate the workspace cache BEFORE publishing the realtime event, so
    // that live clients calling router.refresh() refetch fresh (uncached) data.
    await invalidateWorkspaceDataCache(user.workspaceId);

    await publishRealtime({
      workspaceId: user.workspaceId,
      type: "supplier.created",
      payload: { supplierId: supplier.id, name: supplier.name, country: supplier.country, commodity: supplier.commodity },
      occurredAt: new Date().toISOString(),
    });

    return NextResponse.json({ supplier }, { status: 201 });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    if (error instanceof EntitlementError) return entitlementJson(error);
    throw error;
  }
}