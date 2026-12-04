import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { publicRequestUrl } from "@/lib/request-url";
import { clearSession, getSessionUser, revokeAllSessions } from "@/lib/session";

/**
 * POST /api/auth/signout
 *   - default: logs out the current device (clears the session cookie).
 *   - ?scope=all (or body { scope: "all" }): logs out ALL devices by bumping the
 *     user's session version, immediately invalidating every issued token.
 */
export async function POST(request: NextRequest) {
  const url = new URL(request.url);
  let scope = url.searchParams.get("scope");
  if (!scope) {
    try {
      const body = request.headers.get("content-type")?.includes("application/json")
        ? await request.json()
        : {};
      if (body && typeof body.scope === "string") scope = body.scope;
    } catch {
      // no body
    }
  }

  if (scope === "all") {
    const user = await getSessionUser();
    if (user) {
      await revokeAllSessions(user.id);
      await getPrisma().auditLog.create({
        data: {
          workspaceId: user.workspaceId,
          userId: user.id,
          action: "auth.logout_all_devices",
          entity: "user",
          metadata: { target: user.email },
        },
      }).catch(() => undefined);
    }
  }

  await clearSession();

  // For API/programmatic callers, return JSON; browsers posting a form get a redirect.
  if (request.headers.get("accept")?.includes("application/json")) {
    return NextResponse.json({ ok: true, scope: scope === "all" ? "all" : "current" });
  }
  return NextResponse.redirect(publicRequestUrl(request, "/"), 303);
}
