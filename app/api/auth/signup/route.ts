import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { z } from "zod";
import { getPrisma, isTransientDatabaseError, withDatabaseRetry } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { jsonError, infrastructureJson } from "@/lib/http";
import { sendLoggedEmail, sha256 } from "@/lib/lifecycle-email";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { publicRequestUrl } from "@/lib/request-url";
import { cookieName, sessionCookieOptions, issueSessionToken } from "@/lib/session";

const signupSchema = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(10),
  company: z.string().trim().min(2),
  commodity: z.string().trim().min(2),
  region: z.string().trim().min(2).default("India-first global corridors"),
});

export async function POST(request: NextRequest) {
  try {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return jsonError("Invalid request format. Please submit the sign-up form.", 400);
    }
    const parsed = signupSchema.safeParse(Object.fromEntries(formData.entries()));

    if (!parsed.success) {
      return jsonError("Enter a valid name, work email, company, commodity, and 10+ character password.", 422);
    }
    if (process.env.NODE_ENV === "production" && process.env.EMAIL_SENDER_VERIFIED !== "true") {
      return jsonError("Workspace registration is temporarily unavailable. Please try again later.", 503);
    }
    const ip = request.headers.get("x-real-ip")?.trim() || "edge-unknown";
    await enforceRateLimit(`signup:account:${parsed.data.email}`, 5, 3600);
    await enforceRateLimit(`signup:client:${ip}`, 20, 3600);

    const prisma = getPrisma();
    const existing = await withDatabaseRetry(
      () => prisma.user.findUnique({ where: { email: parsed.data.email }, select: { id: true } }),
      { label: "signup-existing-check" },
    );

    if (existing) {
      return jsonError("An account already exists for this email.", 409);
    }

    const passwordHash = await hash(parsed.data.password, 12);
    const { user, workspace } = await createWorkspaceWithRetry(prisma, {
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash,
      company: parsed.data.company,
      commodity: parsed.data.commodity,
      region: parsed.data.region,
    });

    const { token } = await issueSessionToken(
      {
        id: user.id,
        email: user.email,
        workspaceId: workspace.id,
      },
      {
        userAgent: request.headers.get("user-agent"),
        ip: request.headers.get("x-real-ip")?.trim() || null,
      },
    );
    const verificationToken = crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
    const verificationUrl = publicRequestUrl(request, "/verify-email");
    verificationUrl.searchParams.set("token", verificationToken);
    const tokenHashValue = await sha256(verificationToken);

    await withDatabaseRetry(
      () =>
        prisma.emailVerificationToken.create({
          data: {
            userId: user.id,
            tokenHash: tokenHashValue,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        }),
      { label: "signup-verification-token" },
    );

    await sendLoggedEmail({
      workspaceId: workspace.id,
      message: {
        to: user.email,
        subject: "Verify your Terravyr workspace email",
        text: `Verify your email to secure your Terravyr workspace: ${verificationUrl.toString()}`,
        html: `<p>Verify your email to secure your Terravyr workspace.</p><p><a href="${verificationUrl.toString()}">Verify email</a></p>`,
      },
    });

    const response = NextResponse.redirect(publicRequestUrl(request, "/onboarding"), 303);
    response.cookies.set(cookieName, token, sessionCookieOptions());
    return response;
  } catch (error) {
    if (error instanceof RateLimitError) {
      const response = jsonError("Too many workspace creation attempts. Try again later.", 429);
      response.headers.set("Retry-After", String(error.retryAfterSeconds));
      return response;
    }
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return jsonError("Workspace creation failed.", 500);
  }
}

async function createWorkspaceWithRetry(
  prisma: ReturnType<typeof getPrisma>,
  input: {
    name: string;
    email: string;
    passwordHash: string;
    company: string;
    commodity: string;
    region: string;
  },
) {
  let lastError: unknown;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const userId = crypto.randomUUID();
      const workspaceId = crypto.randomUUID();
      const currentPeriodEnd = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
      const [user, workspace] = await prisma.$transaction([
        prisma.user.create({
          data: {
            id: userId,
            name: input.name,
            email: input.email,
            passwordHash: input.passwordHash,
          },
        }),
        prisma.workspace.create({
          data: {
            id: workspaceId,
            name: input.company,
            primaryCrop: input.commodity,
            region: input.region,
            readiness: 0,
          },
        }),
        prisma.membership.create({
          data: {
            userId,
            workspaceId,
            role: "OWNER",
          },
        }),
        prisma.subscription.create({
          data: {
            workspaceId,
            plan: "trial",
            status: "trialing",
            currentPeriodEnd,
          },
        }),
        prisma.auditLog.create({
          data: {
            workspaceId,
            userId,
            action: "workspace.created",
            entity: "workspace",
            metadata: {
              region: input.region,
              primaryCrop: input.commodity,
            },
          },
        }),
      ]);

      return { user, workspace };
    } catch (error) {
      lastError = error;
      const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
      // Retry on transaction conflicts (P2028/P2034) AND transient connection
      // drops (e.g. Neon "Connection terminated unexpectedly"). The transaction
      // is atomic, so a failed attempt never leaves a partial user/workspace.
      const retryable = ["P2028", "P2034"].includes(code) || isTransientDatabaseError(error);
      if (!retryable || attempt === 4) break;
      await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
    }
  }

  throw lastError;
}
