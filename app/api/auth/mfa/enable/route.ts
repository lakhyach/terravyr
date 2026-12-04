import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { generateBackupCodes, hashBackupCode, verifyTotp } from "@/lib/mfa";
import { requireUser } from "@/lib/session";

const enableSchema = z.object({
  token: z.string().min(6).max(6),
});

// POST /api/auth/mfa/enable
// Verifies the first TOTP code and activates MFA
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const prisma = getPrisma();

    const parsed = enableSchema.safeParse(await request.json());
    if (!parsed.success) {
      return jsonError("A 6-digit code is required.", 422);
    }

    const credential = await prisma.mfaCredential.findUnique({ where: { userId: user.id } });
    if (!credential) {
      return jsonError("Start MFA setup first.", 400);
    }
    if (credential.enabled) {
      return jsonError("MFA is already enabled.", 409);
    }

    if (!verifyTotp(credential.totpSecret, parsed.data.token)) {
      return jsonError("Invalid code. Check your authenticator app and try again.", 401);
    }

    const plainCodes = generateBackupCodes(8);
    const hashedCodes = plainCodes.map(hashBackupCode);

    await prisma.$transaction([
      prisma.mfaCredential.update({
        where: { userId: user.id },
        data: { enabled: true, backupCodes: hashedCodes },
      }),
      prisma.auditLog.create({
        data: {
          workspaceId: user.workspaceId,
          userId: user.id,
          action: "auth.mfa.enabled",
          entity: "user",
          metadata: { method: "totp" },
        },
      }),
    ]);

    return NextResponse.json({ backupCodes: plainCodes });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return jsonError("Failed to enable MFA.", 500);
  }
}
