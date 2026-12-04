import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { hasWorkspaceRole, requireUser } from "@/lib/session";
import { createPortalTokenPair } from "@/lib/portal-tokens";
import { sendLoggedEmail } from "@/lib/lifecycle-email";
import { publicRequestUrl } from "@/lib/request-url";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";

export const runtime = "nodejs";

const batchSchema = z.object({
  supplierIds: z.array(z.string().min(1)).min(1).max(50),
  expiresInDays: z.coerce.number().int().min(1).max(60).default(14),
});

/**
 * POST /api/suppliers/batch-portal
 * Send portal invitations to multiple suppliers at once (11.7 delight feature).
 * Body: { supplierIds: string[], expiresInDays?: number }
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["analyst"])) return jsonError("Analyst access is required.", 403);

    const parsed = batchSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError("supplierIds array (max 50) is required.", 422);

    try {
      await enforceRateLimit(`batch-portal:${user.workspaceId}`, 5, 3600);
    } catch (e) {
      if (e instanceof RateLimitError) return NextResponse.json({ error: "Rate limit: max 5 batch sends per hour" }, { status: 429 });
      throw e;
    }

    const prisma = getPrisma();

    // Fetch requested suppliers that belong to this workspace
    const suppliers = await prisma.supplier.findMany({
      where: {
        id: { in: parsed.data.supplierIds },
        workspaceId: user.workspaceId,
      },
      select: { id: true, name: true },
    });

    const expiresInDays = parsed.data.expiresInDays;
    const results: Array<{
      supplierId: string;
      supplierName: string;
      status: "sent" | "skipped" | "error";
      reason?: string;
    }> = [];

    const portalBaseUrl = publicRequestUrl(request, "/portal");

    for (const supplier of suppliers) {
      // The Supplier model has no contact-email field, so a batch portal invite
      // cannot be addressed. Skip with a clear reason (previously this route
      // crashed at runtime selecting a non-existent column).
      const email: string | null = null;
      if (!email) {
        results.push({ supplierId: supplier.id, supplierName: supplier.name, status: "skipped", reason: "No email address on record" });
        continue;
      }

      try {
        const { token, tokenHash, storageToken } = await createPortalTokenPair();
        const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);

        await prisma.supplierPortalRequest.create({
          data: {
            workspaceId: user.workspaceId,
            supplierId: supplier.id,
            token: storageToken,
            tokenHash,
            supplierName: supplier.name,
            supplierEmail: email,
            expiresAt,
          },
        });

        const portalUrl = new URL(portalBaseUrl.toString());
        portalUrl.searchParams.set("token", token);

        await sendLoggedEmail({
          workspaceId: user.workspaceId,
          message: {
            to: email,
            subject: `${user.workspaceName} is requesting evidence from ${supplier.name}`,
            text: `Hello ${supplier.name},\n\n${user.workspaceName} has invited you to submit evidence and compliance details via Terravyr.\n\n${portalUrl.toString()}\n\nThis link expires in ${expiresInDays} days.\n\n— Terravyr`,
            html: `<p>Hello ${supplier.name},</p><p>${user.workspaceName} has invited you to submit evidence via Terravyr.</p><p><a href="${portalUrl.toString()}">Open secure supplier portal</a></p><p>This link expires in ${expiresInDays} days.</p>`,
          },
        });

        results.push({ supplierId: supplier.id, supplierName: supplier.name, status: "sent" });
      } catch {
        results.push({ supplierId: supplier.id, supplierName: supplier.name, status: "error", reason: "Failed to send invitation" });
      }
    }

    // Log the batch action
    const sentCount = results.filter((r) => r.status === "sent").length;
    await prisma.auditLog.create({
      data: {
        workspaceId: user.workspaceId,
        userId: user.id,
        action: "supplier_portal.batch_invite",
        entity: "supplier_portal_request",
        metadata: { sentCount, totalRequested: parsed.data.supplierIds.length },
      },
    });

    return NextResponse.json({
      sent: sentCount,
      total: suppliers.length,
      results,
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    throw error;
  }
}
