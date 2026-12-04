import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { assertEntitlement, EntitlementError } from "@/lib/entitlements";
import { InfrastructureError } from "@/lib/env";
import { entitlementJson, infrastructureJson, jsonError } from "@/lib/http";
import { sha256 } from "@/lib/lifecycle-email";
import { cookieName, sessionCookieOptions, issueSessionToken } from "@/lib/session";

const acceptSchema = z.object({
  token: z.string().min(32),
  name: z.string().trim().min(2),
  password: z.string().min(10),
});

export async function POST(request: NextRequest) {
  try {
    const parsed = acceptSchema.safeParse(await request.json());

    if (!parsed.success) {
      return jsonError("Invite token, name, and 10+ character password are required.", 422);
    }

    const tokenHash = await sha256(parsed.data.token);
    const prisma = getPrisma();
    const invite = await prisma.invite.findUnique({
      where: { tokenHash },
      include: { workspace: true },
    });

    if (!invite || invite.status !== "pending" || invite.expiresAt < new Date()) {
      return jsonError("Invite link is invalid or expired.", 400);
    }
    await assertEntitlement(invite.workspaceId, "member", 0);

    const passwordHash = await hash(parsed.data.password, 12);
    const user = await prisma.$transaction(
      async (tx) => {
        const user = await tx.user.upsert({
          where: { email: invite.email },
          create: {
            email: invite.email,
            name: parsed.data.name,
            passwordHash,
            emailVerified: new Date(),
          },
          update: {
            name: parsed.data.name,
            passwordHash,
            emailVerified: new Date(),
          },
        });

        await tx.membership.upsert({
          where: {
            userId_workspaceId: {
              userId: user.id,
              workspaceId: invite.workspaceId,
            },
          },
          create: {
            userId: user.id,
            workspaceId: invite.workspaceId,
            role: invite.role,
          },
          update: { role: invite.role },
        });

        await tx.invite.update({
          where: { id: invite.id },
          data: {
            status: "accepted",
            acceptedAt: new Date(),
          },
        });

        await tx.auditLog.create({
          data: {
            workspaceId: invite.workspaceId,
            userId: user.id,
            action: "invite.accepted",
            entity: "membership",
            metadata: { target: user.email, role: invite.role },
          },
        });

        return user;
      },
      { maxWait: 30_000, timeout: 60_000 },
    );

    const { token: session } = await issueSessionToken(
      {
        id: user.id,
        email: user.email,
        workspaceId: invite.workspaceId,
      },
      { userAgent: request.headers.get("user-agent"), ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null },
    );
    const response = NextResponse.json({ ok: true, redirectTo: "/dashboard" });
    response.cookies.set(cookieName, session, sessionCookieOptions());
    return response;
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    if (error instanceof EntitlementError) return entitlementJson(error);
    console.error(error);
    return NextResponse.json({ error: "Invite acceptance failed." }, { status: 500 });
  }
}
