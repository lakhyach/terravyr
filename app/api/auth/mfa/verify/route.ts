import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { cookies } from "next/headers";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { verifyBackupCode, verifyTotp } from "@/lib/mfa";
import {
  cookieName,
  mfaPendingCookieName,
  sessionCookieOptions,
  issueSessionToken,
  verifyMfaPendingToken,
} from "@/lib/session";

const verifySchema = z.object({
  token: z.string().min(1),
});

// POST /api/auth/mfa/verify
// Verifies TOTP code (or backup code) to complete sign-in
export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    await enforceRateLimit(`mfa:${ip}`, 10, 60);

    const cookieStore = await cookies();
    const pendingToken = cookieStore.get(mfaPendingCookieName)?.value;
    if (!pendingToken) {
      return jsonError("MFA session expired. Sign in again.", 401);
    }

    const claims = await verifyMfaPendingToken(pendingToken);
    if (!claims) {
      return jsonError("MFA session expired. Sign in again.", 401);
    }

    const parsed = verifySchema.safeParse(await request.json());
    if (!parsed.success) {
      return jsonError("A verification code is required.", 422);
    }

    const prisma = getPrisma();
    const credential = await prisma.mfaCredential.findUnique({
      where: { userId: claims.id },
    });

    if (!credential?.enabled) {
      return jsonError("MFA is not configured for this account.", 400);
    }

    // Try TOTP first, then backup codes
    let verified = verifyTotp(credential.totpSecret, parsed.data.token);
    let usedBackupCodeIndex = -1;

    if (!verified) {
      const backup = verifyBackupCode(parsed.data.token, credential.backupCodes);
      if (backup.valid) {
        verified = true;
        usedBackupCodeIndex = backup.index;
      }
    }

    if (!verified) {
      return jsonError("Invalid code. Check your authenticator app and try again.", 401);
    }

    // Consume backup code if used
    if (usedBackupCodeIndex !== -1) {
      const updatedCodes = [...credential.backupCodes];
      updatedCodes.splice(usedBackupCodeIndex, 1);
      await prisma.mfaCredential.update({
        where: { userId: claims.id },
        data: { backupCodes: updatedCodes },
      });
    }

    await prisma.auditLog.create({
      data: {
        workspaceId: claims.workspaceId,
        userId: claims.id,
        action: "auth.mfa.verified",
        entity: "user",
        metadata: {
          method: usedBackupCodeIndex !== -1 ? "backup_code" : "totp",
          ip,
        },
      },
    });

    const { token: sessionToken } = await issueSessionToken(
      {
        id: claims.id,
        email: claims.email,
        workspaceId: claims.workspaceId,
      },
      { userAgent: request.headers.get("user-agent"), ip },
    );

    const response = NextResponse.json({ ok: true, redirect: "/dashboard" });
    response.cookies.set(cookieName, sessionToken, sessionCookieOptions());
    response.cookies.delete(mfaPendingCookieName);
    return response;
  } catch (error) {
    if (error instanceof RateLimitError) {
      const response = jsonError("Too many attempts. Try again later.", 429);
      response.headers.set("Retry-After", String(error.retryAfterSeconds));
      return response;
    }
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return jsonError("MFA verification failed.", 500);
  }
}

// GET /api/auth/mfa/verify — check if a pending MFA session exists
export async function GET() {
  const cookieStore = await cookies();
  const pendingToken = cookieStore.get(mfaPendingCookieName)?.value;
  if (!pendingToken) return jsonError("No MFA session.", 401);
  const claims = await verifyMfaPendingToken(pendingToken);
  if (!claims) return jsonError("MFA session expired.", 401);
  // Return masked email for display
  const [local, domain] = claims.email.split("@");
  const masked = `${local.slice(0, 2)}***@${domain}`;
  return NextResponse.json({ email: masked });
}
