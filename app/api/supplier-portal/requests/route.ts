import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { hasWorkspaceRole, requireUser } from "@/lib/session";
import { createPortalTokenPair } from "@/lib/portal-tokens";
import { publicRequestUrl } from "@/lib/request-url";

export const runtime = "nodejs";

const portalSchema = z.object({
  supplierName: z.string().trim().min(2).max(160),
  supplierEmail: z.string().trim().email().toLowerCase(),
  supplierId: z.string().min(1).optional(),
  recipientName: z.string().trim().max(120).optional(),
  expiresInDays: z.coerce.number().int().min(1).max(60).default(14),
  questionnaire: z.object({
    sections: z.array(z.object({
      title: z.string().min(1).max(120),
      description: z.string().max(400).optional(),
      questions: z.array(z.object({
        id: z.string().min(1).max(60),
        label: z.string().min(1).max(200),
        type: z.enum(["text", "textarea", "number", "boolean", "select", "date", "file"]),
        required: z.boolean().default(false),
        options: z.array(z.string()).optional(),
      })).max(50),
    })).max(10),
  }).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["analyst"])) return jsonError("Analyst access is required.", 403);
    const parsed = portalSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError("Supplier name and email are required.", 422);
    const prisma = getPrisma();
    const { token, tokenHash, storageToken } = await createPortalTokenPair();
    const portal = await prisma.supplierPortalRequest.create({
      data: {
        workspaceId: user.workspaceId,
        token: storageToken,
        tokenHash,
        supplierName: parsed.data.supplierName,
        supplierEmail: parsed.data.supplierEmail,
        supplierId: parsed.data.supplierId ?? null,
        recipientName: parsed.data.recipientName ?? null,
        expiresAt: new Date(Date.now() + parsed.data.expiresInDays * 24 * 60 * 60 * 1000),
        questionnaire: (parsed.data.questionnaire ?? {}) as unknown as object,
        progress: 0,
        history: {
          create: [{ action: "portal.created", actor: user.email }],
        },
      },
    });
    const portalUrl = publicRequestUrl(request, "/portal");
    portalUrl.searchParams.set("token", token);
    await prisma.auditLog.create({
      data: {
        workspaceId: user.workspaceId,
        userId: user.id,
        action: "supplier_portal.created",
        entity: "supplier_portal_request",
        metadata: { portalId: portal.id, sections: parsed.data.questionnaire?.sections.length ?? 0 },
      },
    });
    return NextResponse.json({ portal: { id: portal.id, url: portalUrl.toString(), expiresAt: portal.expiresAt.toISOString() } }, { status: 201 });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Portal request failed." }, { status: 500 });
  }
}

export async function GET() {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["analyst"])) return jsonError("Analyst access is required.", 403);
    const prisma = getPrisma();
    const requests = await prisma.supplierPortalRequest.findMany({
      where: { workspaceId: user.workspaceId },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        attachments: { select: { id: true, fileName: true, contentType: true, size: true, uploadedAt: true } },
        history: { orderBy: { createdAt: "asc" }, take: 12 },
      },
    });
    return NextResponse.json({
      requests: requests.map((r) => ({
        id: r.id,
        supplierName: r.supplierName,
        supplierEmail: r.supplierEmail,
        status: r.status,
        progress: r.progress,
        expiresAt: r.expiresAt.toISOString(),
        respondedAt: r.respondedAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
        attachmentCount: r.attachments.length,
        history: r.history.map((h) => ({ action: h.action, actor: h.actor, detail: h.detail, createdAt: h.createdAt.toISOString() })),
      })),
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Portal listing failed." }, { status: 500 });
  }
}
