import { NextRequest, NextResponse } from "next/server";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError, rethrowControlFlow } from "@/lib/http";
import { hasWorkspaceRole, requireUser } from "@/lib/session";

/**
 * DELETE /api/developers/tokens/[id] — revoke a developer API token.
 *
 * Revocation is immediate: the token is marked revoked (revokedAt set) and
 * authenticateApiToken rejects any subsequent use with 401. Admin-only and
 * workspace-scoped (a token from another workspace returns 404, never revealing
 * its existence). A reason can be supplied and is recorded in the audit trail.
 */
export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["admin"])) return jsonError("Admin access is required.", 403);

    const { id } = await context.params;
    const prisma = getPrisma();

    // Workspace-scoped lookup — never reveal tokens from other workspaces.
    const token = await prisma.apiKey.findFirst({
      where: { id, workspaceId: user.workspaceId },
      select: { id: true, name: true, revokedAt: true },
    });
    if (!token) return jsonError("API token not found.", 404);

    let reason = "Revoked by admin";
    try {
      const body = request.headers.get("content-type")?.includes("application/json")
        ? await request.json()
        : {};
      if (body && typeof body.reason === "string" && body.reason.trim()) {
        reason = body.reason.trim().slice(0, 240);
      }
    } catch {
      // no body — use default reason
    }

    if (token.revokedAt) {
      return NextResponse.json({ revoked: true, alreadyRevoked: true });
    }

    await withDatabaseRetry(
      () =>
        prisma.$transaction([
          prisma.apiKey.update({
            where: { id: token.id },
            data: { revokedAt: new Date(), revokedReason: reason },
          }),
          prisma.auditLog.create({
            data: {
              workspaceId: user.workspaceId,
              userId: user.id,
              action: "api_token.revoked",
              entity: "api_key",
              metadata: { target: token.name, tokenId: token.id, reason },
            },
          }),
        ]),
      { label: "api-token-revoke" },
    );

    return NextResponse.json({ revoked: true });
  } catch (error) {
    rethrowControlFlow(error);
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "API token revocation failed." }, { status: 500 });
  }
}
