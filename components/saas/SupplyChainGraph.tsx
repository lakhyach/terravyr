"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

export type ChainNode = {
  id: string;
  label: string;
  type: "brand" | "processor" | "trader" | "producer" | "farm";
  tier: number;
  risk: "Critical" | "High" | "Medium" | "Low" | "Minimal";
  country?: string;
  commodity?: string;
  children?: string[];
};

type Props = {
  nodes: ChainNode[];
  width?: number;
  height?: number;
};

const RISK_COLOR: Record<string, { fill: string; border: string; text: string; particle: string }> = {
  Critical: { fill: "#fef2f2", border: "#ef4444", text: "#b91c1c", particle: "#f87171" },
  High:     { fill: "#fff7ed", border: "#f97316", text: "#c2410c", particle: "#fb923c" },
  Medium:   { fill: "#fefce8", border: "#eab308", text: "#854d0e", particle: "#fbbf24" },
  Low:      { fill: "#f0fdf4", border: "#22c55e", text: "#15803d", particle: "#4ade80" },
  Minimal:  { fill: "#f8fafc", border: "#94a3b8", text: "#475569", particle: "#cbd5e1" },
};

const TIER_LABELS: Record<number, string> = {
  0: "Your Brand",
  1: "Processors / Traders",
  2: "Importers",
  3: "Producers / Farmers",
  4: "Farms / Plots",
};

const NODE_W = 160;
const NODE_H = 56;
const H_GAP = 80;
const V_GAP = 20;

function buildLayout(nodes: ChainNode[]): Map<string, { x: number; y: number }> {
  const tiers = new Map<number, ChainNode[]>();
  for (const n of nodes) {
    const list = tiers.get(n.tier) ?? [];
    list.push(n);
    tiers.set(n.tier, list);
  }

  const positions = new Map<string, { x: number; y: number }>();
  let maxHeight = 0;

  for (const [, tierNodes] of Array.from(tiers.entries())) {
    const h = tierNodes.length * (NODE_H + V_GAP) - V_GAP;
    if (h > maxHeight) maxHeight = h;
  }

  for (const [tier, tierNodes] of Array.from(tiers.entries())) {
    const x = tier * (NODE_W + H_GAP);
    const h = tierNodes.length * (NODE_H + V_GAP) - V_GAP;
    const startY = (maxHeight - h) / 2;
    tierNodes.forEach((n, i) => {
      positions.set(n.id, { x, y: startY + i * (NODE_H + V_GAP) });
    });
  }

  return positions;
}

/** Evaluate a cubic bezier curve at parameter t */
function bezierPoint(
  x1: number, y1: number,
  cx1: number, cy1: number,
  cx2: number, cy2: number,
  x2: number, y2: number,
  t: number,
): { x: number; y: number } {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const mt3 = mt2 * mt;
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: mt3 * x1 + 3 * mt2 * t * cx1 + 3 * mt * t2 * cx2 + t3 * x2,
    y: mt3 * y1 + 3 * mt2 * t * cy1 + 3 * mt * t2 * cy2 + t3 * y2,
  };
}

type EdgeData = {
  x1: number; y1: number;
  cx: number;
  x2: number; y2: number;
  risk: string;
};

type Particle = {
  t: number;       // position along path [0,1]
  speed: number;   // units per frame
  alpha: number;   // opacity
};

const PARTICLES_PER_EDGE = 3;

export function SupplyChainGraph({ nodes }: Props) {
  const [selectedNode, setSelectedNode] = useState<ChainNode | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const positions = buildLayout(nodes);
  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  const edges: EdgeData[] = [];
  for (const node of nodes) {
    const pos = positions.get(node.id);
    if (!pos) continue;
    for (const childId of node.children ?? []) {
      const childPos = positions.get(childId);
      const child = nodeById.get(childId);
      if (!childPos || !child) continue;
      edges.push({
        x1: pos.x + NODE_W,
        y1: pos.y + NODE_H / 2,
        cx: (pos.x + NODE_W + childPos.x) / 2,
        x2: childPos.x,
        y2: childPos.y + NODE_H / 2,
        risk: child.risk,
      });
    }
  }

  // Calculate SVG bounds
  let svgW = 0;
  let svgH = 0;
  for (const pos of Array.from(positions.values())) {
    if (pos.x + NODE_W > svgW) svgW = pos.x + NODE_W;
    if (pos.y + NODE_H > svgH) svgH = pos.y + NODE_H;
  }
  svgW += 24;
  svgH += 24;

  const maxTier = nodes.length ? Math.max(...nodes.map((n) => n.tier)) : 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Initialise particles spread across each edge
    const particles: Array<{ edge: EdgeData; p: Particle }> = edges.flatMap((edge) =>
      Array.from({ length: PARTICLES_PER_EDGE }, (_, i) => ({
        edge,
        p: {
          t: i / PARTICLES_PER_EDGE,
          speed: 0.003 + (i % 2) * 0.0008,
          alpha: 0.6 + (i % 3) * 0.13,
        },
      }))
    );

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const { edge, p } of particles) {
        p.t += p.speed;
        if (p.t > 1) p.t -= 1;

        const pt = bezierPoint(
          edge.x1, edge.y1,
          edge.cx, edge.y1,
          edge.cx, edge.y2,
          edge.x2, edge.y2,
          p.t,
        );

        const color = RISK_COLOR[edge.risk]?.particle ?? "#94a3b8";
        // Glow
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = color.replace(")", `, ${p.alpha * 0.25})`).replace("rgb", "rgba").replace("#", "rgba(").replace(/rgba\(([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/, (_, r, g, b) =>
          `rgba(${parseInt(r, 16)}, ${parseInt(g, 16)}, ${parseInt(b, 16)}`);
        // Use simpler approach:
        ctx.globalAlpha = p.alpha * 0.2;
        ctx.fillStyle = color;
        ctx.fill();

        // Core dot
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2.2, 0, Math.PI * 2);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = color;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      rafRef.current = requestAnimationFrame(draw);
    };

    rafRef.current = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edges.length, svgW, svgH]);

  return (
    <div className="overflow-x-auto">
      <div className="mx-auto w-fit">
      {/* Tier labels */}
      <div className="mb-1 flex text-[10px] font-bold uppercase tracking-wider text-zinc-400">
        {Array.from({ length: maxTier + 1 }, (_, i) => (
          <div
            key={i}
            className="text-center"
            style={{ width: NODE_W + (i < maxTier ? H_GAP : 0), flexShrink: 0 }}
          >
            {TIER_LABELS[i] ?? `Tier ${i}`}
          </div>
        ))}
      </div>

      {/* SVG + Canvas composite */}
      <div className="relative" style={{ width: svgW, height: svgH }}>
        <svg
          width={svgW}
          height={svgH}
          className="absolute inset-0"
          aria-hidden="true"
        >
          {edges.map((e, i) => (
            <path
              key={i}
              d={`M ${e.x1},${e.y1} C ${e.cx},${e.y1} ${e.cx},${e.y2} ${e.x2},${e.y2}`}
              fill="none"
              stroke={RISK_COLOR[e.risk]?.border ?? "#d1d5db"}
              strokeWidth={1.5}
              opacity={0.45}
            />
          ))}
          {nodes.map((node) => {
            const pos = positions.get(node.id);
            if (!pos) return null;
            const colors = RISK_COLOR[node.risk] ?? RISK_COLOR.Minimal;
            return (
              <foreignObject
                key={node.id}
                x={pos.x}
                y={pos.y}
                width={NODE_W}
                height={NODE_H}
              >
                <div
                  className="flex h-full cursor-pointer flex-col justify-center rounded-lg border px-3 py-1.5 text-left shadow-sm transition hover:opacity-80"
                  style={{ background: colors.fill, borderColor: colors.border }}
                  onClick={() => setSelectedNode(selectedNode?.id === node.id ? null : node)}
                >
                  <p
                    className="truncate text-[11px] font-bold leading-tight"
                    style={{ color: colors.text }}
                  >
                    {node.label}
                  </p>
                  <div className="flex items-center gap-1 mt-0.5">
                    <span className="text-[9px] text-zinc-400 uppercase tracking-wide">
                      {node.type}
                    </span>
                    {node.country && (
                      <>
                        <span className="text-zinc-300">·</span>
                        <span className="text-[9px] text-zinc-400">{node.country}</span>
                      </>
                    )}
                  </div>
                  <span
                    className="mt-1 text-[9px] font-semibold"
                    style={{ color: colors.text }}
                  >
                    {node.risk} risk
                  </span>
                </div>
              </foreignObject>
            );
          })}
        </svg>

        {/* Particle canvas overlay */}
        <canvas
          ref={canvasRef}
          width={svgW}
          height={svgH}
          className="pointer-events-none absolute inset-0"
          aria-hidden="true"
        />
      </div>
      </div>

      {/* Selected node detail card */}
      {selectedNode && (
        <div
          className="mt-3 flex items-start justify-between gap-3 rounded-xl border p-4"
          style={{
            borderColor: RISK_COLOR[selectedNode.risk]?.border ?? "#d1d5db",
            background: RISK_COLOR[selectedNode.risk]?.fill ?? "#f9fafb",
          }}
        >
          <div>
            <p className="text-sm font-bold" style={{ color: RISK_COLOR[selectedNode.risk]?.text }}>
              {selectedNode.label}
            </p>
            <div className="mt-0.5 flex flex-wrap gap-2 text-xs text-zinc-500">
              <span className="capitalize">{selectedNode.type}</span>
              {selectedNode.country && <span>· {selectedNode.country}</span>}
              {selectedNode.commodity && <span>· {selectedNode.commodity}</span>}
              <span>· Tier {selectedNode.tier}</span>
            </div>
            <p className="mt-1 text-xs font-semibold" style={{ color: RISK_COLOR[selectedNode.risk]?.text }}>
              {selectedNode.risk} risk
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedNode(null)}
            className="shrink-0 text-zinc-400 hover:text-zinc-700"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Risk legend */}
      <div className="mt-3 flex flex-wrap gap-3">
        {(["Critical", "High", "Medium", "Low", "Minimal"] as const).map((tier) => (
          <div key={tier} className="flex items-center gap-1.5">
            <div
              className="size-3 rounded-sm border"
              style={{ background: RISK_COLOR[tier].fill, borderColor: RISK_COLOR[tier].border }}
            />
            <span className="text-[10px] text-zinc-400">{tier}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

