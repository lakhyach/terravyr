/**
 * Enterprise Knowledge Graph (V12 Phase 2).
 *
 * A queryable, in-memory relationship graph over a `WorkspaceData` snapshot. It
 * links Workspace → Supplier → Plot / Evidence, and connects suppliers to their
 * Risk, Forecast, DDS and Action context by composing the EXISTING intelligence
 * layer (`WorkspaceInsights`) — it does NOT recompute risk/evidence/forecast logic.
 *
 * The graph powers grounded answers to relational questions such as:
 *   "Which suppliers have expired evidence and affect forecast risk?"
 *   "What is blocking DDS for my riskiest supplier?"
 *
 * Pure + deterministic. Every node/edge traces to a real workspace record or an
 * insight figure — no fabricated entities.
 */

import type { WorkspaceData } from "@/lib/workspace-data";
import { buildWorkspaceInsights, type WorkspaceInsights } from "@/lib/workspace-insights";

export type GraphNodeType = "workspace" | "supplier" | "plot" | "evidence" | "risk" | "forecast" | "dds";

export type GraphNode = {
  id: string;
  type: GraphNodeType;
  label: string;
  /** Real, citation-friendly attributes drawn from the workspace record/insight. */
  attrs: Record<string, string | number | boolean | null>;
};

export type GraphEdgeType =
  | "HAS_PLOT"
  | "HAS_EVIDENCE"
  | "AT_RISK" // supplier → risk context
  | "AFFECTS_FORECAST" // supplier → forecast (on the critical path)
  | "BLOCKS_DDS" // supplier → dds readiness blocker
  | "HAS_EXPIRED_EVIDENCE"; // supplier → evidence (expired)

export type GraphEdge = {
  from: string;
  to: string;
  type: GraphEdgeType;
  label: string;
  weight?: number;
};

/** Citation-shaped reference so graph answers render the same clickable links as the Copilot. */
export type GraphCitation = {
  entityType: "supplier" | "plot" | "evidence" | "report";
  entityId: string;
  entityName: string;
};

export type GraphQueryResult = {
  query: string;
  answer: string;
  matchedSuppliers: Array<{ id: string; name: string; reason: string }>;
  citations: GraphCitation[];
};

const EXPIRED = (expiresAt: string | null | undefined, now: Date): boolean =>
  Boolean(expiresAt) && new Date(expiresAt as string).getTime() < now.getTime();

export class KnowledgeGraph {
  readonly nodes: Map<string, GraphNode> = new Map();
  readonly edges: GraphEdge[] = [];
  readonly insights: WorkspaceInsights;
  private readonly now: Date;
  private readonly adjacency: Map<string, GraphEdge[]> = new Map();

  constructor(private readonly data: WorkspaceData, insights?: WorkspaceInsights, now: Date = new Date()) {
    this.now = now;
    this.insights = insights ?? buildWorkspaceInsights(data, now);
    this.build();
  }

  private addNode(node: GraphNode): void {
    this.nodes.set(node.id, node);
  }

  private addEdge(edge: GraphEdge): void {
    this.edges.push(edge);
    const list = this.adjacency.get(edge.from) ?? [];
    list.push(edge);
    this.adjacency.set(edge.from, list);
  }

  private build(): void {
    const { data } = this;

    // Workspace root.
    this.addNode({
      id: "workspace",
      type: "workspace",
      label: "Workspace",
      attrs: {
        readiness: this.insights.readiness.score,
        grade: this.insights.readiness.grade,
        suppliers: data.metrics.supplierCount,
        daysToDeadline: this.insights.readiness.daysToDeadline,
      },
    });

    // Supplier nodes.
    const riskById = new Map(this.insights.risk.criticalPath.map((s) => [s.id, s.score]));
    for (const s of data.suppliers) {
      const id = `supplier:${s.id}`;
      this.addNode({
        id,
        type: "supplier",
        label: s.name,
        attrs: {
          country: s.country,
          commodity: s.commodity,
          risk: s.risk,
          evidencePct: s.evidence,
          plots: s.plots,
          status: s.status,
          riskScore: riskById.get(s.id) ?? null,
        },
      });
    }

    // Plot → supplier edges.
    for (const p of data.plots) {
      const pid = `plot:${p.id}`;
      this.addNode({
        id: pid,
        type: "plot",
        label: `${p.crop} plot (${p.supplier})`,
        attrs: {
          supplierId: p.supplierId,
          crop: p.crop,
          hectares: p.hectares,
          deforestationRisk: p.deforestationRisk,
          gfwAlertActive: Boolean(p.gfwAlertActive),
        },
      });
      if (this.nodes.has(`supplier:${p.supplierId}`)) {
        this.addEdge({
          from: `supplier:${p.supplierId}`,
          to: pid,
          type: "HAS_PLOT",
          label: p.gfwAlertActive ? "has plot (GFW alert active)" : "has plot",
          weight: p.gfwAlertActive ? 1 : 0,
        });
      }
    }

    // Evidence → supplier edges (+ expired flag).
    for (const d of data.documents) {
      if (!d.supplierId) continue;
      const did = `evidence:${d.id}`;
      const expired = EXPIRED(d.expiresAt, this.now);
      this.addNode({
        id: did,
        type: "evidence",
        label: `${d.type}: ${d.title}`,
        attrs: { supplierId: d.supplierId, status: d.status, confidence: d.confidence, expired },
      });
      const supplierNode = `supplier:${d.supplierId}`;
      if (this.nodes.has(supplierNode)) {
        this.addEdge({ from: supplierNode, to: did, type: "HAS_EVIDENCE", label: "has evidence" });
        if (expired) {
          this.addEdge({ from: supplierNode, to: did, type: "HAS_EXPIRED_EVIDENCE", label: "has expired evidence", weight: 1 });
        }
      }
    }

    // Risk / forecast / dds context nodes + supplier links.
    this.addNode({
      id: "forecast",
      type: "forecast",
      label: "Forecast",
      attrs: {
        projectedAtDeadline: this.insights.forecast.projectedReadinessAtDeadline,
        willMeetDeadline: this.insights.forecast.willMeetDeadline,
        weeklyImprovementRate: this.insights.forecast.weeklyImprovementRate,
      },
    });
    this.addNode({
      id: "dds",
      type: "dds",
      label: "DDS readiness",
      attrs: { ready: this.insights.dds.ready, notReady: this.insights.dds.notReady, totalScore: this.insights.dds.totalScore },
    });

    // Critical-path suppliers affect the forecast/risk outlook.
    for (const s of this.insights.risk.criticalPath) {
      const supplierNode = `supplier:${s.id}`;
      if (!this.nodes.has(supplierNode)) continue;
      this.addEdge({ from: supplierNode, to: "forecast", type: "AFFECTS_FORECAST", label: `on critical path (risk ${s.score}/100)`, weight: s.score });
      this.addEdge({ from: supplierNode, to: "dds", type: "AT_RISK", label: `risk tier ${s.tier}`, weight: s.score });
    }

    // DDS blockers: suppliers below the readiness threshold (not in the ready set).
    const readyEvidenceFloor = 80;
    for (const s of data.suppliers) {
      const supplierNode = `supplier:${s.id}`;
      if (s.evidence < readyEvidenceFloor || s.plots === 0) {
        this.addEdge({
          from: supplierNode,
          to: "dds",
          type: "BLOCKS_DDS",
          label: s.plots === 0 ? "no mapped plots" : `evidence ${s.evidence}% below ${readyEvidenceFloor}%`,
          weight: readyEvidenceFloor - s.evidence,
        });
      }
    }
  }

  // ── Traversal primitives ────────────────────────────────────────────────

  neighbors(nodeId: string): GraphNode[] {
    return (this.adjacency.get(nodeId) ?? [])
      .map((e) => this.nodes.get(e.to))
      .filter((n): n is GraphNode => Boolean(n));
  }

  edgesFrom(nodeId: string, type?: GraphEdgeType): GraphEdge[] {
    const list = this.adjacency.get(nodeId) ?? [];
    return type ? list.filter((e) => e.type === type) : list;
  }

  nodesByType(type: GraphNodeType): GraphNode[] {
    return [...this.nodes.values()].filter((n) => n.type === type);
  }

  /** Suppliers that have at least one expired evidence document. */
  suppliersWithExpiredEvidence(): GraphNode[] {
    return this.nodesByType("supplier").filter((s) => this.edgesFrom(s.id, "HAS_EXPIRED_EVIDENCE").length > 0);
  }

  /** Suppliers on the risk critical path (i.e. those degrading the forecast). */
  suppliersAffectingForecast(): GraphNode[] {
    return this.nodesByType("supplier").filter((s) => this.edgesFrom(s.id, "AFFECTS_FORECAST").length > 0);
  }

  /** Suppliers currently blocking DDS readiness, ordered by how far below threshold they are. */
  suppliersBlockingDds(): Array<{ node: GraphNode; reason: string; weight: number }> {
    return this.nodesByType("supplier")
      .map((s) => {
        const edge = this.edgesFrom(s.id, "BLOCKS_DDS")[0];
        return edge ? { node: s, reason: edge.label, weight: edge.weight ?? 0 } : null;
      })
      .filter((x): x is { node: GraphNode; reason: string; weight: number } => Boolean(x))
      .sort((a, b) => b.weight - a.weight);
  }

  private toCitation(node: GraphNode): GraphCitation {
    return { entityType: "supplier", entityId: node.id.replace(/^supplier:/, ""), entityName: node.label };
  }

  /**
   * Answer a relational question against the graph. Keyword-routed, deterministic,
   * and fully grounded — returns matched suppliers with the exact reason each
   * matched plus citation-shaped references.
   */
  query(question: string): GraphQueryResult {
    const q = question.toLowerCase();
    const wantsExpired = /\bexpir(ed|ing)?\b/.test(q);
    const wantsForecast = /\bforecast|deadline|projection|on track|at risk\b/.test(q);
    const wantsDds = /\bdds|due diligence\b/.test(q);
    const wantsPlots = /\bplot|geoloc|gps|mapp/.test(q);
    const wantsRisk = /\brisk|riskiest|dangerous|exposure\b/.test(q);

    // "expired evidence AND affect forecast" — the headline relational query.
    if (wantsExpired && wantsForecast) {
      const expiredSet = new Set(this.suppliersWithExpiredEvidence().map((n) => n.id));
      const matches = this.suppliersAffectingForecast().filter((n) => expiredSet.has(n.id));
      return this.formatResult(question, matches.length ? matches : this.suppliersWithExpiredEvidence(),
        matches.length ? "have expired evidence and sit on the forecast critical path" : "have expired evidence");
    }

    if (wantsExpired) {
      return this.formatResult(question, this.suppliersWithExpiredEvidence(), "have one or more expired evidence documents");
    }

    if (wantsDds) {
      const blocking = this.suppliersBlockingDds();
      return {
        query: question,
        answer: blocking.length
          ? `${blocking.length} supplier(s) are blocking DDS readiness. Top blockers: ${blocking.slice(0, 3).map((b) => `${b.node.label} (${b.reason})`).join("; ")}.`
          : "No suppliers are blocking DDS readiness — all meet the threshold.",
        matchedSuppliers: blocking.map((b) => ({ id: b.node.id.replace(/^supplier:/, ""), name: b.node.label, reason: b.reason })),
        citations: blocking.slice(0, 5).map((b) => this.toCitation(b.node)),
      };
    }

    if (wantsForecast || wantsRisk) {
      return this.formatResult(question, this.suppliersAffectingForecast(), "are on the risk critical path and degrade the readiness forecast");
    }

    if (wantsPlots) {
      const noPlots = this.nodesByType("supplier").filter((s) => Number(s.attrs.plots) === 0);
      return this.formatResult(question, noPlots, "have no mapped production plots (EUDR requires geolocation)");
    }

    // Default: highest-risk suppliers.
    return this.formatResult(question, this.suppliersAffectingForecast(), "are your highest-risk suppliers");
  }

  private formatResult(question: string, matches: GraphNode[], reason: string): GraphQueryResult {
    const matchedSuppliers = matches.map((n) => ({ id: n.id.replace(/^supplier:/, ""), name: n.label, reason }));
    const answer = matches.length
      ? `${matches.length} supplier(s) ${reason}: ${matches.slice(0, 6).map((n) => n.label).join(", ")}${matches.length > 6 ? ", and others" : ""}.`
      : `No suppliers ${reason}.`;
    return { query: question, answer, matchedSuppliers, citations: matches.slice(0, 6).map((n) => this.toCitation(n)) };
  }

  /** Compact textual summary of the graph for inclusion in an AI system prompt. */
  toContextSummary(): string {
    const suppliers = this.nodesByType("supplier").length;
    const plots = this.nodesByType("plot").length;
    const evidence = this.nodesByType("evidence").length;
    const expired = this.suppliersWithExpiredEvidence();
    const criticalPath = this.suppliersAffectingForecast();
    const ddsBlockers = this.suppliersBlockingDds();
    return [
      `KNOWLEDGE GRAPH (relationships — deterministic): ${suppliers} suppliers, ${plots} plots, ${evidence} evidence docs.`,
      `- Suppliers with expired evidence: ${expired.map((n) => n.label).join(", ") || "none"}.`,
      `- Suppliers on the forecast critical path: ${criticalPath.map((n) => n.label).join(", ") || "none"}.`,
      `- Top DDS blockers: ${ddsBlockers.slice(0, 5).map((b) => `${b.node.label} (${b.reason})`).join("; ") || "none"}.`,
    ].join("\n");
  }
}

export function buildKnowledgeGraph(data: WorkspaceData, insights?: WorkspaceInsights, now: Date = new Date()): KnowledgeGraph {
  return new KnowledgeGraph(data, insights, now);
}
