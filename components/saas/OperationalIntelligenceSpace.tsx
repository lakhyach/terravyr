"use client";

/**
 * Operational Intelligence Space — the dashboard view of the industrial digital
 * twin. Renders the downloaded Leipzig industrial-area model (IndustrialModelScene,
 * calm/operational framing) with live workspace counts and AI-monitoring overlays
 * on top.
 */

import { IndustrialModelScene } from "@/components/saas/IndustrialModelScene";
import type {
  ActivityRecord, AiJobRecord, EvidenceRecord, PlotRecord, ReportRecord, SupplierRecord, WorkspaceSignalModel,
} from "@/lib/workspace-data";

export type OperationalIntelligenceSpaceProps = {
  suppliers: SupplierRecord[];
  plots: PlotRecord[];
  documents: EvidenceRecord[];
  reports: ReportRecord[];
  activity: ActivityRecord[];
  aiJobs: AiJobRecord[];
  signalModel?: WorkspaceSignalModel;
};

const AGENTS = ["Supplier", "Risk", "Evidence", "Forecast", "Compliance", "Executive"];

export function OperationalIntelligenceSpace(props: OperationalIntelligenceSpaceProps) {
  const counts = {
    Suppliers: props.suppliers.length, Plots: props.plots.length, Evidence: props.documents.length,
    Audits: props.reports.length, AI: props.aiJobs.length,
  };

  return (
    <div className="relative h-[560px] w-full overflow-hidden rounded-sm border border-zinc-800 bg-black">
      <IndustrialModelScene />

      <div className="pointer-events-none absolute left-5 top-5 max-w-56 rounded-sm border border-emerald-900/50 bg-black/55 p-4 text-white backdrop-blur-xl">
        <p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-emerald-300/80">
          <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" /> Industrial ecosystem · live
        </p>
        <div className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-xs font-medium text-zinc-300">
          {Object.entries(counts).map(([k, v]) => (
            <span key={k} className="contents"><span>{k}</span><strong className="text-right font-bold text-white">{v}</strong></span>
          ))}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-5 bottom-4 flex flex-wrap items-center gap-2">
        <span className="text-[9px] font-black uppercase tracking-[0.2em] text-emerald-300/70">AI monitoring · live</span>
        {AGENTS.map((a) => (
          <span key={a} className="inline-flex items-center gap-1.5 rounded-full border border-emerald-900/40 bg-black/55 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-300 backdrop-blur-xl">
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" /> {a}
          </span>
        ))}
      </div>

      {props.suppliers.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <p className="text-sm text-zinc-400">Add suppliers to bring your industrial ecosystem to life.</p>
        </div>
      )}
    </div>
  );
}
