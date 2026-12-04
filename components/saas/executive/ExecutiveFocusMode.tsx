"use client";

/**
 * Executive Focus Mode (V16 Phase 2) — a distraction-free, board-ready decision
 * view. Opens a full-screen overlay that answers, in ~30 seconds: where are we
 * now, where are we heading, and what are the critical actions. Every figure is
 * passed in from the live insight layer (no fabrication here).
 */

import { useEffect, useState } from "react";
import { Maximize2, X } from "lucide-react";

export type FocusSummary = {
  workspaceName: string;
  readiness: number;
  grade: string;
  daysToDeadline: number;
  riskScore: number;
  riskTier: string;
  highRiskCount: number;
  projected: number;
  mitigated: number;
  willMeet: boolean;
  ddsReady: number;
  ddsTotal: number;
  criticalActions: Array<{ title: string; impact: string; gain: number }>;
};

export function ExecutiveFocusMode({ summary }: { summary: FocusSummary }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-4 py-2.5 text-xs font-black uppercase tracking-wider text-zinc-700 transition hover:-translate-y-0.5"
      >
        <Maximize2 className="size-4" /> Focus mode
      </button>

      {open && (
        <div className="fixed inset-0 z-100 flex flex-col bg-zinc-950 text-white">
          <div className="flex items-center justify-between border-b border-zinc-800 px-8 py-5">
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.22em] text-green-300/70">Executive focus · {summary.workspaceName}</p>
              <p className="mt-1 text-sm text-zinc-500">{summary.daysToDeadline} days to the EUDR enforcement deadline</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close focus mode" className="flex size-10 items-center justify-center rounded-full border border-zinc-700 text-zinc-300 transition hover:bg-white/10 hover:text-white">
              <X className="size-5" />
            </button>
          </div>

          <div className="grid flex-1 gap-px overflow-y-auto bg-zinc-800 lg:grid-cols-3">
            {/* Current state */}
            <div className="flex flex-col justify-center bg-zinc-950 px-8 py-10">
              <p className="text-[11px] font-black uppercase tracking-[0.22em] text-zinc-500">Where we are</p>
              <p className="mt-4 text-7xl font-medium tracking-tighter">{summary.readiness}<span className="text-3xl text-zinc-500">%</span></p>
              <p className="mt-2 text-lg text-zinc-300">Readiness · Grade {summary.grade}</p>
              <div className="mt-8 space-y-2 text-sm text-zinc-400">
                <p>Risk posture <span className="font-semibold text-white">{summary.riskScore}/100</span> ({summary.riskTier})</p>
                <p>High-risk suppliers <span className="font-semibold text-white">{summary.highRiskCount}</span></p>
                <p>DDS ready <span className="font-semibold text-white">{summary.ddsReady}/{summary.ddsTotal}</span></p>
              </div>
            </div>

            {/* Future state */}
            <div className="flex flex-col justify-center bg-zinc-950 px-8 py-10">
              <p className="text-[11px] font-black uppercase tracking-[0.22em] text-zinc-500">Where we are heading</p>
              <p className={`mt-4 text-7xl font-medium tracking-tighter ${summary.willMeet ? "text-green-400" : "text-orange-400"}`}>
                {summary.projected}<span className="text-3xl text-zinc-500">%</span>
              </p>
              <p className="mt-2 text-lg text-zinc-300">Projected at deadline · {summary.willMeet ? "On track" : "At risk"}</p>
              <div className="mt-8 space-y-2 text-sm text-zinc-400">
                <p>With recommended actions <span className="font-semibold text-green-300">{summary.mitigated}%</span></p>
                <p>Target threshold <span className="font-semibold text-white">80%</span></p>
              </div>
            </div>

            {/* Critical actions */}
            <div className="flex flex-col justify-center bg-zinc-950 px-8 py-10">
              <p className="text-[11px] font-black uppercase tracking-[0.22em] text-zinc-500">What to do now</p>
              <ol className="mt-4 space-y-4">
                {summary.criticalActions.length === 0 && <li className="text-lg text-green-300">You&apos;re all caught up.</li>}
                {summary.criticalActions.map((a, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold text-zinc-950">{i + 1}</span>
                    <div>
                      <p className="text-base font-medium leading-snug">{a.title}</p>
                      <p className="mt-0.5 text-xs uppercase tracking-wider text-zinc-500">
                        {a.impact} impact{a.gain > 0 ? ` · ~+${a.gain}% readiness` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
