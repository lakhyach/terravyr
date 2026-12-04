import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import { buildUsageWarnings, projectedOveragePct } from "@/lib/usage-warnings";
import { getEntitlementState } from "@/lib/entitlements";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const state = await getEntitlementState(user.workspaceId);
  const warnings = buildUsageWarnings(
    { usage: state.usage as unknown as Record<string, number>, limits: state.limits as unknown as Record<string, number | boolean> },
    state.planId,
  );
  return NextResponse.json({
    planId: state.planId,
    planName: state.planName,
    subscriptionStatus: state.subscriptionStatus,
    usage: state.usage,
    limits: state.limits,
    warnings,
    projectedOveragePct: projectedOveragePct({
      usage: state.usage as unknown as Record<string, number>,
      limits: state.limits as unknown as Record<string, number | boolean>,
    }),
    checkedAt: new Date().toISOString(),
  });
}
