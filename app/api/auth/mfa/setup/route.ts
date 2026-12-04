import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { generateTotpSecret, generateTotpUri } from "@/lib/mfa";
import { requireUser } from "@/lib/session";

// GET /api/auth/mfa/setup
// Returns a new TOTP secret + URI for enrollment (does NOT enable MFA yet)
export async function GET() {
  try {
    const user = await requireUser();
    const prisma = getPrisma();

    const existing = await prisma.mfaCredential.findUnique({ where: { userId: user.id } });
    if (existing?.enabled) {
      return jsonError("MFA is already enabled.", 409);
    }

    const secret = generateTotpSecret();
    const uri = generateTotpUri(secret, user.email);

    // Persist the unenabled secret so it can be verified in the next step
    await prisma.mfaCredential.upsert({
      where: { userId: user.id },
      create: { userId: user.id, totpSecret: secret, enabled: false },
      update: { totpSecret: secret, enabled: false },
    });

    return NextResponse.json({ secret, uri });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return jsonError("Failed to generate MFA secret.", 500);
  }
}
