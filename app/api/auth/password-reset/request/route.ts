import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { sendLoggedEmail, sha256 } from "@/lib/lifecycle-email";
import { publicRequestUrl } from "@/lib/request-url";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";

const requestSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export async function POST(request: NextRequest) {
  try {
    const parsed = requestSchema.safeParse(await request.json());

    if (!parsed.success) return jsonError("Enter a valid email.", 422);
    const ip = request.headers.get("x-real-ip")?.trim() || "edge-unknown";
    await enforceRateLimit(`password-reset:account:${parsed.data.email}`, 5, 3600);
    await enforceRateLimit(`password-reset:client:${ip}`, 20, 3600);

    const prisma = getPrisma();
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      include: { memberships: { take: 1 } },
    });

    if (user) {
      const token = crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
      const resetUrl = publicRequestUrl(request, "/password-reset");
      resetUrl.searchParams.set("token", token);
      await prisma.passwordResetToken.create({
        data: {
          email: user.email,
          tokenHash: await sha256(token),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });

      const delivery = await sendLoggedEmail({
        workspaceId: user.memberships[0]?.workspaceId,
        message: {
          to: user.email,
          subject: "Reset your Terravyr password",
          text: `Reset your Terravyr password: ${resetUrl.toString()}`,
          html: `<p>Reset your Terravyr password.</p><p><a href="${resetUrl.toString()}">Reset password</a></p>`,
        },
      });

      if (!delivery.sent && delivery.error) return infrastructureJson(delivery.error);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof RateLimitError) {
      const response = jsonError("Too many password reset requests. Try again later.", 429);
      response.headers.set("Retry-After", String(error.retryAfterSeconds));
      return response;
    }
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Password reset request failed." }, { status: 500 });
  }
}
