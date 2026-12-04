import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";
import { MCP_MANIFEST, executeMcpTool } from "@/lib/mcp-server";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";

export const runtime = "nodejs";

/** GET /api/mcp/manifest — Return the MCP tool manifest */
export async function GET() {
  return NextResponse.json(MCP_MANIFEST);
}

/** POST /api/mcp/tools/[name] — Execute an MCP tool */
export async function POST(req: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Rate limit: 60 calls/minute
  try {
    await enforceRateLimit(`mcp:${user.workspaceId}`, 60, 60);
  } catch (e) {
    if (e instanceof RateLimitError) return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
    throw e;
  }

  let body: { tool: string; arguments?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { tool, arguments: toolArgs = {} } = body;
  if (!tool) return NextResponse.json({ error: "Missing 'tool' field" }, { status: 400 });

  const data = await getWorkspaceData(user.workspaceId);
  const eudrDeadline = new Date("2026-12-30");
  const daysToDeadline = Math.max(0, Math.ceil((eudrDeadline.getTime() - Date.now()) / (1000 * 60 * 60 * 24)));

  const workspaceCtx = {
    readiness: data.metrics.workspaceReadiness,
    supplierCount: data.suppliers.length,
    suppliers: data.suppliers.map(s => ({
      id: s.id,
      name: s.name,
      country: s.country,
      commodity: s.commodity,
      evidence: s.evidence,
      risk: s.risk,
    })),
    plots: data.plots.map(p => ({
      id: p.id,
      deforestationRisk: p.deforestationRisk,
      supplier: p.supplier,
      crop: p.crop,
      hectares: p.hectares,
    })),
    documents: data.documents.map(d => ({
      id: d.id,
      title: d.title,
      supplierId: d.supplier,
      status: d.status,
      missing: d.missing,
    })),
    daysToDeadline,
    weeklyImprovementRate: 2,
  };

  const result = executeMcpTool(tool, toolArgs, workspaceCtx);
  return NextResponse.json(result);
}
