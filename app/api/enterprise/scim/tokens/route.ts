/**
 * Enterprise SCIM Token Management
 * Admin-only endpoint for creating, listing, and revoking SCIM Bearer tokens.
 *
 * POST   /api/enterprise/scim/tokens   — Create a new token (returns raw token once)
 * GET    /api/enterprise/scim/tokens   — List all tokens for the workspace
 * DELETE /api/enterprise/scim/tokens   — Revoke a token by ID
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { hasWorkspaceRole, requireUser } from "@/lib/session";
import { createScimToken, revokeScimToken } from "@/lib/scim-auth";

export const runtime = "nodejs";

const createSchema = z.object({
  name: z.string().trim().min(1).max(120),
  expiresInDays: z.number().int().min(1).max(3650).optional(),
});

const revokeSchema = z.object({
  tokenId: z.string().min(1),
});

export async function GET() {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["owner", "admin"])) {
      return jsonError("Admin access is required.", 403);
    }
    const prisma = getPrisma();
    const tokens = await prisma.scimToken.findMany({
      where: { workspaceId: user.workspaceId },
      select: {
        id: true,
        name: true,
        prefix: true,
        active: true,
        expiresAt: true,
        lastUsedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ tokens });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return jsonError("Failed to list SCIM tokens.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["owner", "admin"])) {
      return jsonError("Admin access is required.", 403);
    }
    const body = await request.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Token name is required.", 400);
    }

    const expiresAt = parsed.data.expiresInDays
      ? new Date(Date.now() + parsed.data.expiresInDays * 86_400_000)
      : undefined;

    const { raw, tokenId, prefix } = await createScimToken(
      user.workspaceId,
      parsed.data.name,
      expiresAt,
    );

    const prisma = getPrisma();
    await prisma.auditLog.create({
      data: {
        workspaceId: user.workspaceId,
        userId: user.id,
        action: "scim.token.created",
        entity: "scim_token",
        metadata: { tokenId, prefix, name: parsed.data.name },
      },
    });

    return NextResponse.json(
      {
        tokenId,
        prefix,
        name: parsed.data.name,
        expiresAt: expiresAt?.toISOString() ?? null,
        // Raw token shown ONCE — store it immediately
        token: raw,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return jsonError("Failed to create SCIM token.", 500);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["owner", "admin"])) {
      return jsonError("Admin access is required.", 403);
    }
    const body = await request.json();
    const parsed = revokeSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("tokenId is required.", 400);
    }

    await revokeScimToken(parsed.data.tokenId, user.workspaceId, user.id);
    return NextResponse.json({ revoked: true });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return jsonError("Failed to revoke SCIM token.", 500);
  }
}
