import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { runGfwScan } from "@/lib/gfw-monitoring";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 120;

/**
 * POST /api/jobs/gfw-scan
 * Manual trigger for GFW plot monitoring scan.
 * In production this is called by a cron job (e.g., Vercel cron or Render).
 */
export async function POST(req: NextRequest) {
  // Support both user-initiated and cron-invoked calls
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  let workspaceId: string | undefined;

  if (authHeader === `Bearer ${cronSecret}` && cronSecret) {
    // Cron-authenticated: scan all workspaces
    workspaceId = undefined;
  } else {
    // User-authenticated: scan only their workspace
    const user = await requireUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
      await enforceRateLimit(`gfw-scan:${user.workspaceId}`, 2, 3600);
    } catch (e) {
      if (e instanceof RateLimitError) return NextResponse.json({ error: "Rate limit: 2 scans per hour" }, { status: 429 });
      throw e;
    }

    workspaceId = user.workspaceId;
  }

  const result = await runGfwScan(workspaceId);

  return NextResponse.json({
    success: true,
    ...result,
    scannedAt: new Date().toISOString(),
  });
}
