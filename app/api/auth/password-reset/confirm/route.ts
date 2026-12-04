import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { sha256 } from "@/lib/lifecycle-email";

const confirmSchema = z.object({
  token: z.string().min(32),
  password: z.string().min(10),
});

export async function POST(request: NextRequest) {
  try {
    const parsed = confirmSchema.safeParse(await request.json());

    if (!parsed.success) {
      return jsonError("Valid reset token and 10+ character password are required.", 422);
    }

    const prisma = getPrisma();
    const tokenHash = await sha256(parsed.data.token);
    const reset = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!reset || reset.usedAt || reset.expiresAt < new Date()) {
      return jsonError("Password reset link is invalid or expired.", 400);
    }

    const user = await prisma.user.findUnique({
      where: { email: reset.email },
      include: { memberships: { take: 1 } },
    });

    if (!user) return jsonError("Password reset link is invalid or expired.", 400);
    const workspaceId = user.memberships[0]?.workspaceId;
    if (!workspaceId) return jsonError("Password reset link is invalid or expired.", 400);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash: await hash(parsed.data.password, 12),
          // Password change invalidates every existing session across all devices.
          sessionVersion: { increment: 1 },
        },
      }),
      prisma.passwordResetToken.update({
        where: { id: reset.id },
        data: { usedAt: new Date() },
      }),
      prisma.auditLog.create({
        data: {
          workspaceId,
          userId: user.id,
          action: "auth.password_reset.completed",
          entity: "user",
          metadata: { target: user.email },
        },
      }),
    ]);

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Password reset failed." }, { status: 500 });
  }
}
