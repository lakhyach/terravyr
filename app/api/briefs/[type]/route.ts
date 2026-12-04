/**
 * Executive Briefing API (V8 Phase 2).
 * GET /api/briefs/[type] → deterministic brief built from the unified insight layer.
 * type ∈ weekly | monthly | quarterly | board | investor | compliance
 */
import { NextResponse } from "next/server";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";
import { buildWorkspaceInsights } from "@/lib/workspace-insights";
import { buildExecutiveBrief, type BriefType } from "@/lib/executive-briefing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID: BriefType[] = ["weekly", "monthly", "quarterly", "board", "investor", "compliance"];

export async function GET(_request: Request, { params }: { params: Promise<{ type: string }> }) {
  try {
    const user = await requireUser();
    const { type } = await params;
    if (!VALID.includes(type as BriefType)) {
      return jsonError(`Unknown brief type. Use one of: ${VALID.join(", ")}.`, 422);
    }
    const data = await getWorkspaceData(user.workspaceId);
    const insights = buildWorkspaceInsights(data);
    const brief = buildExecutiveBrief(type as BriefType, insights);
    return NextResponse.json({ brief });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    throw error;
  }
}
