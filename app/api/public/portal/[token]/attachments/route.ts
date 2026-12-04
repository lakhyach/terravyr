import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { assertEntitlements, EntitlementError } from "@/lib/entitlements";
import { InfrastructureError } from "@/lib/env";
import { entitlementJson, infrastructureJson, jsonError } from "@/lib/http";
import { sha256 } from "@/lib/lifecycle-email";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { allowedEvidenceContentTypes, createSignedUpload } from "@/lib/storage";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ token: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { token } = await context.params;
    const prisma = getPrisma();
    const tokenHash = await sha256(token);
    const portal = await prisma.supplierPortalRequest.findUnique({
      where: { tokenHash },
      select: { id: true, workspaceId: true, status: true, expiresAt: true, supplierName: true, supplierEmail: true, progress: true },
    });
    if (!portal || portal.status === "submitted" || portal.expiresAt < new Date()) {
      return jsonError("Portal link is invalid or expired.", 404);
    }
    await enforceRateLimit(`portal-upload:${portal.id}`, 20, 3600);
    const body = await request.json().catch(() => ({}));
    const fileName = String(body.fileName ?? "attachment.pdf");
    const contentType = String(body.contentType ?? "application/pdf");
    const size = Number(body.size ?? 0);
    if (!size || size <= 0) return jsonError("File size is required.", 422);
    if (size > 50 * 1024 * 1024) return jsonError("Attachment must be 50MB or smaller.", 422);
    if (!allowedEvidenceContentTypes.has(contentType)) return jsonError("Unsupported attachment content type.", 422);
    await assertEntitlements(portal.workspaceId, [
      { feature: "upload_files" },
      { feature: "upload_file_size_mb", increment: Math.ceil(size / (1024 * 1024)) },
    ]);

    const upload = await createSignedUpload({
      workspaceId: portal.workspaceId,
      fileName,
      contentType,
      size,
    });
    await prisma.supplierPortalAttachment.create({
      data: {
        portalId: portal.id,
        fileName: fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 160),
        storageKey: upload.key,
        contentType,
        size,
      },
    });
    return NextResponse.json({
      upload,
      portalId: portal.id,
    });
  } catch (error) {
    if (error instanceof RateLimitError) return NextResponse.json({ error: "Too many portal upload requests." }, { status: 429, headers: { "Retry-After": String(error.retryAfterSeconds) } });
    if (error instanceof EntitlementError) return entitlementJson(error);
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Portal upload sign failed." }, { status: 500 });
  }
}
