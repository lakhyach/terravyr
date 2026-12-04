import { NextResponse } from "next/server";
import { getLiveFeedSnapshot } from "@/lib/live-feed";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return NextResponse.json(await getLiveFeedSnapshot(user.workspaceId));
}
