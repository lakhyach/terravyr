import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { sha256 } from "@/lib/lifecycle-email";

export async function POST(request: NextRequest) {
  try {
    const { token = "" } = await request.json();
    const tokenHash = await sha256(String(token));
    const prisma = getPrisma();
    const verification = await prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
    });

    if (!verification || verification.usedAt || verification.expiresAt < new Date()) {
      return jsonError("Email verification link is invalid or expired.", 400);
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: verification.userId },
        data: { emailVerified: new Date() },
      }),
      prisma.emailVerificationToken.update({
        where: { id: verification.id },
        data: { usedAt: new Date() },
      }),
    ]);

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Email verification failed." }, { status: 500 });
  }
}
