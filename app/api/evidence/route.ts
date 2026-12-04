import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { assertEntitlement, EntitlementError } from "@/lib/entitlements";
import { InfrastructureError } from "@/lib/env";
import { entitlementJson, infrastructureJson, jsonError } from "@/lib/http";
import { publishRealtime } from "@/lib/realtime";
import { hasWorkspaceRole, requireUser } from "@/lib/session";

const evidenceSchema = z.object({
  title: z.string().trim().min(1),
  type: z.string().trim().min(1),
  supplierId: z.string().optional(),
  storageKey: z.string().optional(),
  rawText: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["analyst"])) return jsonError("Analyst access is required to upload evidence.", 403);
    const parsed = evidenceSchema.safeParse(await request.json());

    if (!parsed.success) {
      return jsonError("Evidence title and type are required.", 422);
    }

    const prisma = getPrisma();
    await assertEntitlement(user.workspaceId, "document");
    const supplier = parsed.data.supplierId
      ? await prisma.supplier.findFirst({
          where: {
            id: parsed.data.supplierId,
            workspaceId: user.workspaceId,
          },
          select: { id: true },
        })
      : null;

    if (parsed.data.supplierId && !supplier) {
      return jsonError("Supplier not found in this workspace.", 404);
    }
    if (parsed.data.storageKey && !parsed.data.storageKey.startsWith(`workspaces/${user.workspaceId}/evidence/`)) {
      return jsonError("Evidence storage key does not belong to this workspace.", 403);
    }

    const documentId = crypto.randomUUID();
    const checksum = parsed.data.storageKey || (await sha256(parsed.data.rawText || parsed.data.title));
    const [document] = await withDatabaseRetry(() =>
      prisma.$transaction([
        prisma.evidenceDocument.create({
          data: {
            id: documentId,
            workspaceId: user.workspaceId,
            supplierId: supplier?.id,
            title: parsed.data.title,
            type: parsed.data.type,
            storageUrl: parsed.data.storageKey,
            rawText: parsed.data.rawText,
            status: "UPLOADED",
            confidence: 0,
          },
        }),
        prisma.evidenceVersion.create({
          data: {
            documentId,
            version: 1,
            checksum,
            storageUrl: parsed.data.storageKey,
            notes: "Initial evidence upload",
          },
        }),
        prisma.auditLog.create({
          data: {
            workspaceId: user.workspaceId,
            userId: user.id,
            action: "evidence.uploaded",
            entity: "evidence_document",
            metadata: {
              target: parsed.data.title,
              documentId,
            },
          },
        }),
      ]),
      { label: "evidence-create" },
    );

    await publishRealtime({
      workspaceId: user.workspaceId,
      type: "evidence.uploaded",
      payload: { documentId: document.id, title: document.title, status: document.status },
      occurredAt: new Date().toISOString(),
    });

    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    if (error instanceof EntitlementError) return entitlementJson(error);
    console.error(error);
    return NextResponse.json({ error: "Evidence creation failed." }, { status: 500 });
  }
}

async function sha256(value: string) {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
