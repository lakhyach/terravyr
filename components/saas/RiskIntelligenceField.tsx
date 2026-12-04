"use client";

/**
 * Risk Intelligence Field — the RISK view of the industrial operational intelligence view.
 * Renders the downloaded Leipzig industrial-area model (IndustrialModelScene) in
 * its risk framing, with threat-environment and forecast overlays driven by the
 * real risk + forecast engines layered on top.
 */

import { useMemo } from "react";
import { IndustrialModelScene } from "@/components/saas/IndustrialModelScene";

export type RiskFieldNode = {
  id: string; name: string; country: string; commodity: string;
  score: number; tier: string; evidence: number;
  attention: "now" | "next" | "later"; topFactor: string; recommendation: string;
};
export type RiskFieldForecast = { current: number; projected: number; mitigated: number; willMeet: boolean; days: number; weeklyRate: number };
export type RiskIntelligenceFieldProps = {
  nodes: RiskFieldNode[]; forecast: RiskFieldForecast; overallScore: number; overallTier: string; highRiskCount: number;
};

export function RiskIntelligenceField({ nodes, forecast, overallScore, overallTier, highRiskCount }: RiskIntelligenceFieldProps) {
  const zoneCounts = useMemo(() => ({
    now: nodes.filter((n) => n.attention === "now").length,
    next: nodes.filter((n) => n.attention === "next").length,
    later: nodes.filter((n) => n.attention === "later").length,
  }), [nodes]);

  return (
    <div className="relative h-[560px] w-full overflow-hidden rounded-xl border border-zinc-800 bg-black">
      <IndustrialModelScene />

      <div className="pointer-events-none absolute left-5 top-5 rounded-sm border border-zinc-800 bg-black/55 p-4 text-white backdrop-blur-xl">
        <p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">
          <span className="size-1.5 animate-pulse rounded-full bg-red-400" /> Threat environment · live
        </p>
        <p className="mt-2 text-3xl font-medium tracking-tighter">{overallScore}<span className="text-base text-zinc-500">/100</span></p>
        <p className="text-xs font-medium text-zinc-400">{overallTier} · {highRiskCount} high-risk</p>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[10px] font-bold uppercase tracking-wider">
          <span className="rounded bg-red-500/15 px-1.5 py-1 text-red-300">Now {zoneCounts.now}</span>
          <span className="rounded bg-amber-500/15 px-1.5 py-1 text-amber-300">Next {zoneCounts.next}</span>
          <span className="rounded bg-green-500/15 px-1.5 py-1 text-green-300">Later {zoneCounts.later}</span>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-5 bottom-4 flex flex-wrap items-center justify-center gap-3 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-zinc-400" /> Now {forecast.current}%</span>
        <span className="flex items-center gap-1.5"><span className={`size-2 rounded-full ${forecast.willMeet ? "bg-green-400" : "bg-orange-400"}`} /> Projected {forecast.projected}%</span>
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-green-400" /> Mitigated {forecast.mitigated}%</span>
        <span className="text-zinc-500">· {forecast.days}d to deadline</span>
      </div>

      {nodes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <p className="text-sm text-zinc-400">No suppliers yet — add suppliers to populate the threat environment.</p>
        </div>
      )}
    </div>
  );
}
