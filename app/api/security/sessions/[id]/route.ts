import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError, rethrowControlFlow } from "@/lib/http";
import { revokeDeviceSession, requireUser } from "@/lib/session";

/**
 * DELETE /api/security/sessions/[id] — selectively revoke one device session.
 *
 * Scoped to the requesting user: you can only revoke your OWN sessions, so a
 * session belonging to another user (or workspace) returns 404 and is never
 * affected. Revocation is immediate — the revoked device's next request, SSE
 * re-check, dashboard load, API call, export, and upload are all denied.
 */
export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await context.params;

    let reason = "Revoked by user";
    try {
      const body = request.headers.get("content-type")?.includes("application/json")
        ? await request.json()
        : {};
      if (body && typeof body.reason === "string" && body.reason.trim()) {
        reason = body.reason.trim().slice(0, 240);
      }
    } catch {
      // no body
    }

    const ok = await revokeDeviceSession(user.id, id, reason);
    if (!ok) return jsonError("Session not found.", 404);

    await getPrisma()
      .auditLog.create({
        data: {
          workspaceId: user.workspaceId,
          userId: user.id,
          action: "auth.session.revoked",
          entity: "device_session",
          metadata: { sessionId: id, reason },
        },
      })
      .catch(() => undefined);

    return NextResponse.json({ revoked: true });
  } catch (error) {
    rethrowControlFlow(error);
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Session revocation failed." }, { status: 500 });
  }
}
