import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { hasWorkspaceRole, requireUser } from "@/lib/session";
import { createPortalTokenPair } from "@/lib/portal-tokens";
import { sendLoggedEmail } from "@/lib/lifecycle-email";
import { publicRequestUrl } from "@/lib/request-url";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";

export const runtime = "nodejs";

/**
 * POST /api/supplier-portal/[requestId]/resend
 * Re-sends an existing portal invitation with a fresh token (11.9 delight feature).
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ requestId: string }> },
) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["analyst"])) return jsonError("Analyst access is required.", 403);

    const { requestId } = await params;

    try {
      await enforceRateLimit(`portal-resend:${user.workspaceId}`, 20, 3600);
    } catch (e) {
      if (e instanceof RateLimitError) return NextResponse.json({ error: "Rate limit: max 20 resends per hour" }, { status: 429 });
      throw e;
    }

    const prisma = getPrisma();

    const existing = await prisma.supplierPortalRequest.findFirst({
      where: { id: requestId, workspaceId: user.workspaceId },
    });

    if (!existing) return jsonError("Portal request not found.", 404);
    if (existing.respondedAt) return jsonError("This portal request has already been completed.", 409);

    // Generate a fresh token and extend expiry by 14 days
    const { token, tokenHash, storageToken } = await createPortalTokenPair();
    const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

    await prisma.supplierPortalRequest.update({
      where: { id: requestId },
      data: { token: storageToken, tokenHash, expiresAt },
    });

    const portalUrl = publicRequestUrl(request, "/portal");
    portalUrl.searchParams.set("token", token);

    await sendLoggedEmail({
      workspaceId: user.workspaceId,
      message: {
        to: existing.supplierEmail,
        subject: `Reminder: ${user.workspaceName} is requesting evidence from ${existing.supplierName}`,
        text: `Hello ${existing.supplierName},\n\nThis is a reminder from ${user.workspaceName} to submit your compliance evidence via Terravyr.\n\n${portalUrl.toString()}\n\nThis link expires in 14 days.\n\n— Terravyr`,
        html: `<p>Hello ${existing.supplierName},</p><p>This is a reminder from ${user.workspaceName}. Please submit your compliance evidence via Terravyr.</p><p><a href="${portalUrl.toString()}">Open secure supplier portal</a></p><p>This link expires in 14 days.</p>`,
      },
    });

    await prisma.auditLog.create({
      data: {
        workspaceId: user.workspaceId,
        userId: user.id,
        action: "supplier_portal.resent",
        entity: `supplier_portal_request:${requestId}`,
        metadata: { supplierName: existing.supplierName, newExpiresAt: expiresAt },
      },
    });

    return NextResponse.json({
      success: true,
      portalRequestId: requestId,
      newExpiresAt: expiresAt.toISOString(),
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    throw error;
  }
}
