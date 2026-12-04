import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import { getOperationalPulse } from "@/lib/operational-pulse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const pulse = await getOperationalPulse(user.workspaceId);
  return NextResponse.json(pulse);
}
