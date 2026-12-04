/**
 * Supply Chain Graph API
 * GET /api/supply-chain/graph — Supply chain graph for the workspace
 *
 * Returns nodes and edges for the supply chain visualization.
 * Query params: supplierId?, commodity?, tier?
 */

import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { getPrisma } from "@/lib/db";
import { buildSupplyChainGraphData } from "@/lib/ai-risk";
import { getWorkspaceData } from "@/lib/workspace-data";
import { rethrowControlFlow } from "@/lib/http";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const supplierId = searchParams.get("supplierId") ?? undefined;
    const commodity = searchParams.get("commodity") ?? undefined;
    const tierParam = searchParams.get("tier");
    const maxTier = tierParam ? parseInt(tierParam, 10) : undefined;

    const prisma = getPrisma();
    void prisma; // may be used for chain nodes in future

    // Load workspace data for supplier context
    const data = await getWorkspaceData(user.workspaceId);

    // Filter suppliers if supplierId or commodity requested
    let suppliers = data.suppliers;
    if (supplierId) {
      suppliers = suppliers.filter((s) => s.id === supplierId);
    }
    if (commodity) {
      suppliers = suppliers.filter((s) =>
        s.commodity.toLowerCase() === commodity.toLowerCase()
      );
    }

    // Build graph data
    const nodes = buildSupplyChainGraphData({
      workspaceName: user.workspaceName,
      suppliers: suppliers.map((s) => ({
        id: s.id,
        name: s.name,
        country: s.country,
        commodity: s.commodity,
        risk: s.risk,
        plots: s.plots,
      })),
    });

    // Apply tier filter
    const filteredNodes = maxTier && !isNaN(maxTier)
      ? nodes.filter((n) => (n.tier ?? 0) <= maxTier)
      : nodes;

    return NextResponse.json({
      nodes: filteredNodes,
      metadata: {
        workspaceId: user.workspaceId,
        supplierFilter: supplierId ?? null,
        commodityFilter: commodity ?? null,
        totalSuppliers: suppliers.length,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    rethrowControlFlow(err);
    logger.error({ err }, "Supply chain graph API failed");
    return NextResponse.json({ error: "Failed to build supply chain graph" }, { status: 500 });
  }
}
