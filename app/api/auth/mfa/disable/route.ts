import { NextRequest, NextResponse } from "next/server";
import { compare } from "bcryptjs";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { requireUser } from "@/lib/session";

const disableSchema = z.object({
  password: z.string().min(1),
});

// POST /api/auth/mfa/disable
// Disables MFA after confirming password
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const prisma = getPrisma();

    const parsed = disableSchema.safeParse(await request.json());
    if (!parsed.success) {
      return jsonError("Password confirmation is required.", 422);
    }

    const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
    if (!dbUser?.passwordHash) return jsonError("Cannot verify identity.", 400);

    const passwordOk = await compare(parsed.data.password, dbUser.passwordHash);
    if (!passwordOk) return jsonError("Incorrect password.", 401);

    await prisma.$transaction([
      prisma.mfaCredential.deleteMany({ where: { userId: user.id } }),
      prisma.auditLog.create({
        data: {
          workspaceId: user.workspaceId,
          userId: user.id,
          action: "auth.mfa.disabled",
          entity: "user",
          metadata: {},
        },
      }),
    ]);

    return NextResponse.json({ disabled: true });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return jsonError("Failed to disable MFA.", 500);
  }
}
