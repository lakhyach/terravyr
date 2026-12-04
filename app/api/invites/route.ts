import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { assertEntitlement, EntitlementError } from "@/lib/entitlements";
import { InfrastructureError } from "@/lib/env";
import { entitlementJson, infrastructureJson, jsonError } from "@/lib/http";
import { sendLoggedEmail, sha256 } from "@/lib/lifecycle-email";
import { publicRequestUrl } from "@/lib/request-url";
import { publishRealtime } from "@/lib/realtime";
import { hasWorkspaceRole, requireUser } from "@/lib/session";

const inviteSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  role: z.enum(["ADMIN", "ANALYST", "VIEWER"]).default("ANALYST"),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["admin"])) return jsonError("Admin access is required.", 403);
    const parsed = inviteSchema.safeParse(await request.json());

    if (!parsed.success) return jsonError("Invite email and role are required.", 422);

    await assertEntitlement(user.workspaceId, "member");
    const token = crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
    const tokenHash = await sha256(token);
    const inviteUrl = publicRequestUrl(request, "/invite");
    inviteUrl.searchParams.set("token", token);
    const prisma = getPrisma();
    const invite = await prisma.$transaction(
      async (tx) => {
        const invite = await tx.invite.create({
          data: {
            workspaceId: user.workspaceId,
            email: parsed.data.email,
            role: parsed.data.role,
            tokenHash,
            invitedById: user.id,
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          },
        });

        await tx.auditLog.create({
          data: {
            workspaceId: user.workspaceId,
            userId: user.id,
            action: "invite.created",
            entity: "invite",
            metadata: { target: parsed.data.email, role: parsed.data.role },
          },
        });

        return invite;
      },
      { maxWait: 30_000, timeout: 60_000 },
    );

    const delivery = await sendLoggedEmail({
      workspaceId: user.workspaceId,
      message: {
        to: invite.email,
        subject: `${user.name} invited you to Terravyr`,
        text: `Join ${user.workspaceName} on Terravyr: ${inviteUrl.toString()}`,
        html: `<p>${user.name} invited you to join ${user.workspaceName} on Terravyr.</p><p><a href="${inviteUrl.toString()}">Accept invite</a></p>`,
      },
    });

    if (!delivery.sent && delivery.error) return infrastructureJson(delivery.error);

    await publishRealtime({
      workspaceId: user.workspaceId,
      type: "member.invited",
      payload: { inviteId: invite.id, email: invite.email, role: invite.role },
      occurredAt: new Date().toISOString(),
    });

    return NextResponse.json(
      {
        invite: { id: invite.id, email: invite.email, role: invite.role, status: invite.status },
        emailDelivery: delivery.sent ? "sent" : "failed",
      },
      { status: delivery.sent ? 201 : 202 },
    );
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    if (error instanceof EntitlementError) return entitlementJson(error);
    console.error(error);
    return NextResponse.json({ error: "Invite creation failed." }, { status: 500 });
  }
}
