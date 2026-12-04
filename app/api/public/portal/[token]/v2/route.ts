import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { publishRealtime } from "@/lib/realtime";
import { sha256 } from "@/lib/lifecycle-email";

export const runtime = "nodejs";

const supplierResponseSchema = z.object({
  responses: z.record(z.string(), z.unknown()).optional(),
  notes: z.string().max(8000).optional(),
  supplier: z.string().trim().min(1).max(160).optional(),
});

type RouteContext = { params: Promise<{ token: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { token } = await context.params;
    const portal = await findActivePortal(token);
    if (!portal) return jsonError("Portal link is invalid or expired.", 404);
    return NextResponse.json({
      portal: {
        id: portal.id,
        supplierName: portal.supplierName,
        supplierEmail: portal.supplierEmail,
        expiresAt: portal.expiresAt.toISOString(),
        questionnaire: portal.questionnaire ?? defaultQuestionnaire(),
        progress: portal.progress,
        status: portal.status,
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
    const portal = await findActivePortal(token);
    if (!portal) return jsonError("Portal link is invalid or expired.", 404);
    const parsed = supplierResponseSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError("A response is required.", 422);

    const prisma = getPrisma();
    const updated = await withDatabaseRetry(() =>
      prisma.supplierPortalRequest.update({
        where: { id: portal.id },
        data: {
          status: "submitted",
          progress: 100,
          respondedAt: new Date(),
          responsePayload: { ...parsed.data, responses: parsed.data.responses ?? {} } as unknown as object,
          history: {
            create: [
              { action: "portal.responded", actor: parsed.data.supplier ?? portal.supplierName, detail: "Supplier submitted responses" },
            ],
          },
        },
      }),
    { label: "portal-respond" });

    await prisma.auditLog.create({
      data: {
        workspaceId: portal.workspaceId,
        action: "supplier_portal.responded",
        entity: "supplier_portal_request",
        metadata: { portalId: portal.id, supplier: parsed.data.supplier ?? portal.supplierName, responses: Object.keys(parsed.data.responses ?? {}).length },
      },
    });

    await publishRealtime({
      workspaceId: portal.workspaceId,
      type: "supplier_portal.responded",
      payload: { portalId: portal.id, supplier: parsed.data.supplier ?? portal.supplierName },
      occurredAt: new Date().toISOString(),
    });

    return NextResponse.json({ status: updated.status, progress: updated.progress });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Portal response failed." }, { status: 500 });
  }
}

async function findActivePortal(token: string) {
  const prisma = getPrisma();
  const tokenHash = await sha256(token);
  const portal = await prisma.supplierPortalRequest.findUnique({ where: { tokenHash } });
  if (!portal || portal.status === "submitted" || portal.expiresAt < new Date()) return null;
  return portal;
}

function defaultQuestionnaire() {
  return {
    sections: [
      {
        title: "Sourcing identity",
        description: "Confirm the operating identity behind this evidence request.",
        questions: [
          { id: "supplier_name", label: "Supplier / cooperative name", type: "text", required: true },
          { id: "country", label: "Country of operation", type: "text", required: true },
          { id: "hectares", label: "Total production hectares", type: "number", required: false },
        ],
      },
      {
        title: "Compliance",
        description: "Regulatory and ethical confirmation.",
        questions: [
          { id: "deforestation_free", label: "Production is deforestation-free", type: "boolean", required: true },
          { id: "legality_documented", label: "Land tenure and legality are documented", type: "boolean", required: true },
          { id: "notes", label: "Additional context for the buyer", type: "textarea", required: false },
        ],
      },
    ],
  };
}