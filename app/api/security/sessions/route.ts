import { NextResponse } from "next/server";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, rethrowControlFlow } from "@/lib/http";
import { listUserDeviceSessions, peekSessionSid, requireUser } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/security/sessions — the current user's active devices/sessions. */
export async function GET() {
  try {
    const user = await requireUser();
    const sid = await peekSessionSid();
    const sessions = await listUserDeviceSessions(user.id, sid);
    return NextResponse.json({ sessions, currentSessionId: sid });
  } catch (error) {
    rethrowControlFlow(error);
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    return NextResponse.json({ error: "Failed to list sessions." }, { status: 500 });
  }
}
