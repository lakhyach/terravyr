"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { TrendingUp, Minus, Rocket } from "lucide-react";
import type { WorkspaceForecast, ForecastHorizon } from "@/lib/forecast-engine";

const HORIZONS: ForecastHorizon[] = [30, 60, 90, 180];

const SCENARIOS = [
  { key: "doNothing", label: "Do nothing", icon: Minus, bar: "bg-zinc-400", text: "text-zinc-500" },
  { key: "currentPace", label: "Current pace", icon: TrendingUp, bar: "bg-green-600", text: "text-green-700" },
  { key: "recommendedActions", label: "Recommended actions", icon: Rocket, bar: "bg-emerald-500", text: "text-emerald-700" },
] as const;

export function ForecastCenter({ forecast }: { forecast: WorkspaceForecast }) {
  const [horizon, setHorizon] = useState<ForecastHorizon>(90);
  const point = forecast.readiness.find((p) => p.horizonDays === horizon) ?? forecast.readiness[0];

  return (
    <section className="rounded-2xl border border-zinc-200/70 bg-white/80 p-6 shadow-sm backdrop-blur">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.18em] text-zinc-400">Forecast center</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-zinc-900">Readiness trajectory</h2>
          <p className="mt-1 text-sm text-zinc-500">
            Deterministic projection from current readiness, measured improvement pace, and evidence expiry.
          </p>
        </div>
        <div className="flex gap-1 rounded-full bg-zinc-100 p-1">
          {HORIZONS.map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => setHorizon(h)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                horizon === h ? "bg-zinc-900 text-white shadow" : "text-zinc-500 hover:text-zinc-800"
              }`}
            >
              {h}d
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4">
        {SCENARIOS.map((s) => {
          const value = point[s.key];
          return (
            <div key={s.key} className="grid grid-cols-[170px_1fr_52px] items-center gap-4">
              <div className="flex items-center gap-2">
                <s.icon className={`size-4 ${s.text}`} />
                <span className="text-sm font-medium text-zinc-700">{s.label}</span>
              </div>
              <div className="relative h-3 overflow-hidden rounded-full bg-zinc-100">
                <motion.div
                  key={`${s.key}-${horizon}`}
                  className={`h-full rounded-full ${s.bar}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${value}%` }}
                  transition={{ duration: 0.7, ease: "easeOut" }}
                />
              </div>
              <span className="text-right text-sm font-bold tabular-nums text-zinc-800">{value}%</span>
            </div>
          );
        })}
      </div>

      <div className="mt-5 grid gap-2 rounded-xl border border-zinc-100 bg-zinc-50/70 p-4 text-sm text-zinc-600">
        <p>{forecast.narrative.doNothing}</p>
        <p>{forecast.narrative.currentPace}</p>
        <p className="font-medium text-emerald-800">{forecast.narrative.recommended}</p>
      </div>

      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs text-zinc-500">
        <span>EUDR deadline projection: <strong className={forecast.willMeetDeadline ? "text-green-700" : "text-red-700"}>{forecast.projectedReadinessAtDeadline}%</strong> ({forecast.willMeetDeadline ? "on track" : "at risk"})</span>
        <span>Evidence expiring in {horizon}d: <strong className="text-zinc-700">{forecast.evidenceExpiringByHorizon[horizon]}</strong></span>
        <span>Projected DDS-ready in {horizon}d: <strong className="text-zinc-700">{forecast.ddsReadyByHorizon[horizon]}</strong></span>
      </div>
    </section>
  );
}
