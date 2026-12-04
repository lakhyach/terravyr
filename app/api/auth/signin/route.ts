import { NextRequest, NextResponse } from "next/server";
import { compare } from "bcryptjs";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { jsonError, infrastructureJson } from "@/lib/http";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { publicRequestUrl } from "@/lib/request-url";
import {
  cookieName,
  mfaPendingCookieName,
  mfaPendingCookieOptions,
  sessionCookieOptions,
  signMfaPendingToken,
  issueSessionToken,
} from "@/lib/session";

const signinSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

export async function POST(request: NextRequest) {
  try {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return jsonError("Invalid request format. Please submit the sign-in form.", 400);
    }
    const parsed = signinSchema.safeParse(Object.fromEntries(formData.entries()));

    if (!parsed.success) {
      return jsonError("Enter a valid email and password.", 422);
    }
    // Account-based throttling cannot be bypassed by rotating a spoofed
    // X-Forwarded-For header. Keep the IP bucket as a secondary control.
    const ip = request.headers.get("x-real-ip")?.trim() || "edge-unknown";
    await enforceRateLimit(`signin:account:${parsed.data.email}`, 10, 60);
    await enforceRateLimit(`signin:client:${ip}`, 30, 60);

    const prisma = getPrisma();
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      include: {
        memberships: {
          include: { workspace: true },
          orderBy: { id: "asc" },
          take: 1,
        },
        mfaCredential: { select: { enabled: true } },
      },
    });

    if (!user?.passwordHash) {
      return jsonError("Invalid email or password.", 401);
    }

    const passwordOk = await compare(parsed.data.password, user.passwordHash);
    const membership = user.memberships[0];

    if (!passwordOk || !membership) {
      return jsonError("Invalid email or password.", 401);
    }

    // If MFA is enabled, issue a short-lived pending token and redirect to challenge
    if (user.mfaCredential?.enabled) {
      const mfaToken = await signMfaPendingToken({
        id: user.id,
        email: user.email,
        workspaceId: membership.workspaceId,
      });
      const response = NextResponse.redirect(publicRequestUrl(request, "/signin/mfa"), 303);
      response.cookies.set(mfaPendingCookieName, mfaToken, mfaPendingCookieOptions());
      return response;
    }

    await prisma.auditLog.create({
      data: {
        workspaceId: membership.workspaceId,
        userId: user.id,
        action: "auth.signin",
        entity: "user",
        metadata: {
          userAgent: request.headers.get("user-agent"),
        },
      },
    });

    const { token } = await issueSessionToken(
      {
        id: user.id,
        email: user.email,
        workspaceId: membership.workspaceId,
      },
      { userAgent: request.headers.get("user-agent"), ip },
    );

    // Session fixation prevention: clear any pre-auth cookies before issuing the new session.
    const response = NextResponse.redirect(publicRequestUrl(request, "/dashboard"), 303);
    response.cookies.delete(cookieName);
    response.cookies.delete(mfaPendingCookieName);
    response.cookies.set(cookieName, token, sessionCookieOptions());
    return response;
  } catch (error) {
    if (error instanceof RateLimitError) {
      const response = jsonError("Too many sign-in attempts. Try again later.", 429);
      response.headers.set("Retry-After", String(error.retryAfterSeconds));
      return response;
    }
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return jsonError("Sign in failed.", 500);
  }
}
