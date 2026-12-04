/**
 * Terravyr MCP (Model Context Protocol) Server
 *
 * Exposes Terravyr workspace data as an MCP tool server.
 * Allows AI assistants (Claude, GPT-4, Copilot) to query
 * live compliance data programmatically.
 *
 * Endpoints: GET /api/mcp/manifest, POST /api/mcp/tools/[name]
 *
 * Reference: https://modelcontextprotocol.io/specification
 */

export const MCP_MANIFEST = {
  name: "terravyr-compliance",
  version: "1.0.0",
  description: "EUDR compliance intelligence — suppliers, evidence, plots, risk analysis",
  tools: [
    {
      name: "get_workspace_summary",
      description: "Get overall compliance readiness, supplier count, evidence coverage, and EUDR deadline status",
      inputSchema: {
        type: "object",
        properties: {},
        required: [],
      },
    },
    {
      name: "get_suppliers",
      description: "List suppliers with their compliance status, evidence coverage, and risk level",
      inputSchema: {
        type: "object",
        properties: {
          risk: { type: "string", enum: ["High", "Critical", "Medium", "Low", "all"], description: "Filter by risk level" },
          limit: { type: "number", description: "Maximum results to return (default: 20)" },
        },
        required: [],
      },
    },
    {
      name: "get_evidence_gaps",
      description: "Get suppliers with low evidence coverage (below threshold)",
      inputSchema: {
        type: "object",
        properties: {
          threshold: { type: "number", description: "Evidence percentage threshold (default: 80)" },
        },
        required: [],
      },
    },
    {
      name: "get_high_risk_plots",
      description: "Get production plots with high deforestation risk",
      inputSchema: {
        type: "object",
        properties: {
          limit: { type: "number", description: "Maximum results to return (default: 10)" },
        },
        required: [],
      },
    },
    {
      name: "get_compliance_forecast",
      description: "Get AI-powered compliance deadline prediction and readiness projection",
      inputSchema: {
        type: "object",
        properties: {},
        required: [],
      },
    },
  ],
};

export type McpToolInput = Record<string, unknown>;
export type McpToolResult = {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
};

/**
 * Execute an MCP tool call. Returns structured result for the AI agent.
 */
export function executeMcpTool(
  toolName: string,
  input: McpToolInput,
  workspaceData: {
    readiness: number;
    supplierCount: number;
    suppliers: Array<{ id: string; name: string; country: string; commodity: string; evidence: number; risk: string }>;
    plots: Array<{ id: string; deforestationRisk: string; supplier: string; crop: string; hectares: number }>;
    documents: Array<{ id: string; title: string; supplierId: string; status: string; missing: string[] }>;
    daysToDeadline: number;
    weeklyImprovementRate: number;
  }
): McpToolResult {
  try {
    switch (toolName) {
      case "get_workspace_summary": {
        const text = JSON.stringify({
          readiness: `${workspaceData.readiness}%`,
          totalSuppliers: workspaceData.supplierCount,
          daysToEudrDeadline: workspaceData.daysToDeadline,
          projectedReadiness: `${Math.min(100, Math.round(workspaceData.readiness + workspaceData.weeklyImprovementRate * (workspaceData.daysToDeadline / 7)))}%`,
          onTrack: (workspaceData.readiness + workspaceData.weeklyImprovementRate * (workspaceData.daysToDeadline / 7)) >= 95,
        }, null, 2);
        return { content: [{ type: "text", text }] };
      }

      case "get_suppliers": {
        const riskFilter = input.risk as string | undefined;
        const limit = (input.limit as number | undefined) ?? 20;
        let suppliers = workspaceData.suppliers;
        if (riskFilter && riskFilter !== "all") {
          suppliers = suppliers.filter(s => s.risk === riskFilter);
        }
        const text = JSON.stringify(suppliers.slice(0, limit), null, 2);
        return { content: [{ type: "text", text }] };
      }

      case "get_evidence_gaps": {
        const threshold = (input.threshold as number | undefined) ?? 80;
        const gaps = workspaceData.suppliers
          .filter(s => s.evidence < threshold)
          .sort((a, b) => a.evidence - b.evidence)
          .slice(0, 20)
          .map(s => ({ id: s.id, name: s.name, coverage: `${s.evidence}%`, gap: `${threshold - s.evidence}% needed`, risk: s.risk }));
        return { content: [{ type: "text", text: JSON.stringify(gaps, null, 2) }] };
      }

      case "get_high_risk_plots": {
        const limit = (input.limit as number | undefined) ?? 10;
        const highRisk = workspaceData.plots
          .filter(p => p.deforestationRisk === "High" || p.deforestationRisk === "Critical")
          .slice(0, limit);
        return { content: [{ type: "text", text: JSON.stringify(highRisk, null, 2) }] };
      }

      case "get_compliance_forecast": {
        const projected = Math.min(100, Math.round(workspaceData.readiness + workspaceData.weeklyImprovementRate * (workspaceData.daysToDeadline / 7)));
        const forecast = {
          currentReadiness: `${workspaceData.readiness}%`,
          projectedReadiness: `${projected}%`,
          weeklyImprovementRate: `+${workspaceData.weeklyImprovementRate}%/week`,
          daysRemaining: workspaceData.daysToDeadline,
          willMeetDeadline: projected >= 95,
          recommendation: projected >= 95
            ? "On track to meet EUDR deadline."
            : `Need to accelerate. At current pace will reach ${projected}% — need 95%.`,
        };
        return { content: [{ type: "text", text: JSON.stringify(forecast, null, 2) }] };
      }

      default:
        return {
          content: [{ type: "text", text: `Unknown tool: ${toolName}` }],
          isError: true,
        };
    }
  } catch (error) {
    return {
      content: [{ type: "text", text: `Tool execution error: ${error instanceof Error ? error.message : "Unknown error"}` }],
      isError: true,
    };
  }
}
