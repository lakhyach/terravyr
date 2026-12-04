import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { hasWorkspaceRole, requireUser } from "@/lib/session";
import { createPortalTokenPair } from "@/lib/portal-tokens";
import { sendLoggedEmail } from "@/lib/lifecycle-email";
import { publicRequestUrl } from "@/lib/request-url";
import { publishRealtime } from "@/lib/realtime";

export const runtime = "nodejs";

const portalRequestSchema = z.object({
  supplierId: z.string().min(1).optional(),
  supplierName: z.string().trim().min(2).max(160),
  supplierEmail: z.string().trim().email().toLowerCase(),
  recipientName: z.string().trim().max(120).optional(),
  expiresInDays: z.coerce.number().int().min(1).max(60).default(14),
  payload: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["analyst"])) return jsonError("Analyst access is required.", 403);
    const parsed = portalRequestSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError("Supplier name and email are required.", 422);

    const { token, tokenHash, storageToken } = await createPortalTokenPair();
    const expiresAt = new Date(Date.now() + parsed.data.expiresInDays * 24 * 60 * 60 * 1000);
    const prisma = getPrisma();

    const portalRequest = await prisma.supplierPortalRequest.create({
      data: {
        workspaceId: user.workspaceId,
        supplierId: parsed.data.supplierId ?? null,
        token: storageToken,
        tokenHash,
        supplierName: parsed.data.supplierName,
        supplierEmail: parsed.data.supplierEmail,
        recipientName: parsed.data.recipientName,
        expiresAt,
        payload: (parsed.data.payload ?? null) as unknown as object,
      },
    });

    const portalUrl = publicRequestUrl(request, "/portal");
    portalUrl.searchParams.set("token", token);

    await sendLoggedEmail({
      workspaceId: user.workspaceId,
      message: {
        to: parsed.data.supplierEmail,
        subject: `${user.workspaceName} is requesting evidence from ${parsed.data.supplierName}`,
        text: `Hello ${parsed.data.supplierName},\n\n${user.workspaceName} has invited you to submit evidence and compliance details via Terravyr. Use the secure link below to upload documents and answer the supplier questionnaire.\n\n${portalUrl.toString()}\n\nThis link expires in ${parsed.data.expiresInDays} days.\n\n— Terravyr`,
        html: `<p>Hello ${parsed.data.supplierName},</p><p>${user.workspaceName} has invited you to submit evidence and compliance details via Terravyr.</p><p><a href="${portalUrl.toString()}">Open secure supplier portal</a></p><p>This link expires in ${parsed.data.expiresInDays} days.</p>`,
      },
    });

    await prisma.auditLog.create({
      data: {
        workspaceId: user.workspaceId,
        userId: user.id,
        action: "supplier_portal.created",
        entity: "supplier_portal_request",
        metadata: { supplierName: parsed.data.supplierName, expiresAt },
      },
    });

    await publishRealtime({
      workspaceId: user.workspaceId,
      type: "supplier_portal.created",
      payload: { portalId: portalRequest.id, supplierName: portalRequest.supplierName, supplierEmail: portalRequest.supplierEmail },
      occurredAt: new Date().toISOString(),
    });

    return NextResponse.json({
      portal: {
        id: portalRequest.id,
        url: portalUrl.toString(),
        token,
        expiresAt: expiresAt.toISOString(),
      },
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Supplier portal request could not be created." }, { status: 500 });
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
      select: {
        id: true,
        supplierName: true,
        supplierEmail: true,
        recipientName: true,
        status: true,
        expiresAt: true,
        respondedAt: true,
        createdAt: true,
      },
    });
    return NextResponse.json({ requests });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Supplier portal listing failed." }, { status: 500 });
  }
}
