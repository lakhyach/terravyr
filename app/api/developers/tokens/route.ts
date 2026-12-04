import { NextRequest, NextResponse } from "next/server";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { assertEntitlement, EntitlementError } from "@/lib/entitlements";
import { InfrastructureError } from "@/lib/env";
import { entitlementJson, infrastructureJson, jsonError } from "@/lib/http";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { hasWorkspaceRole, requireUser } from "@/lib/session";

export async function GET() {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["admin"])) return jsonError("Admin access is required.", 403);
    const prisma = getPrisma();
    const tokens = await prisma.apiKey.findMany({
      where: { workspaceId: user.workspaceId },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      tokens: tokens.map((token) => ({
        id: token.id,
        name: token.name,
        prefix: token.prefix,
        scopes: token.scopes,
        lastUsed: token.lastUsedAt ? token.lastUsedAt.toISOString() : "Never",
        expiresAt: token.expiresAt ? token.expiresAt.toISOString() : null,
        status: token.revokedAt ? "revoked" : "active",
        revokedAt: token.revokedAt ? token.revokedAt.toISOString() : null,
      })),
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    throw error;
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["admin"])) return jsonError("Admin access is required.", 403);
    await enforceRateLimit(`dev:tokens:${user.workspaceId}`, 10, 60);
    const prisma = getPrisma();
    const body = request.headers.get("content-type")?.includes("application/json")
      ? await request.json().catch(() => ({}))
      : {};
    const name = String(body.name || "New integration token");
    const expiresInDays = Number(body.expiresInDays) || null;
    const expiresAt = expiresInDays && expiresInDays > 0
      ? new Date(Date.now() + expiresInDays * 864e5)
      : null;
    await assertEntitlement(user.workspaceId, "api_token");
    const secret = `tvyr_live_${crypto.randomUUID().replaceAll("-", "")}${crypto.randomUUID().replaceAll("-", "")}`;
    const hashedKey = await sha256(secret);
    const prefix = secret.slice(0, 13);
    const scopes = ["suppliers:read", "plots:read", "evidence:read", "reports:read"];

    const tokenId = crypto.randomUUID();
    const [token] = await withDatabaseRetry(() =>
      prisma.$transaction([
        prisma.apiKey.create({
          data: {
            id: tokenId,
            workspaceId: user.workspaceId,
            name,
            prefix,
            hashedKey,
            scopes,
            expiresAt,
          },
        }),
        prisma.auditLog.create({
          data: {
            workspaceId: user.workspaceId,
            userId: user.id,
            action: "api_token.created",
            entity: "api_key",
            metadata: { target: tokenId },
          },
        }),
      ]),
      { label: "api-token-create" },
    );

    return NextResponse.json({
      secret,
      token: {
        id: token.id,
        name: token.name,
        prefix: token.prefix,
        scopes: token.scopes,
        lastUsed: "Never",
        expiresAt: token.expiresAt ? token.expiresAt.toISOString() : null,
      },
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    if (error instanceof EntitlementError) return entitlementJson(error);
    console.error(error);
    return NextResponse.json({ error: "API token creation failed." }, { status: 500 });
  }
}

async function sha256(value: string) {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
