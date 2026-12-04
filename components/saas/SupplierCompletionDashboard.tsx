"use client";

import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import type { SupplierCompletionRow } from "@/lib/operations-dashboards";

type Props = {
  rows: SupplierCompletionRow[];
  totals: { suppliers: number; averageCompletion: number; overdueRequests: number; highRisk: number };
};

export function SupplierCompletionDashboard({ rows, totals }: Props) {
  const sorted = [...rows].sort((a, b) => {
    if (b.overduePortalRequests !== a.overduePortalRequests) return b.overduePortalRequests - a.overduePortalRequests;
    if (b.risk.toLowerCase().includes("high") !== a.risk.toLowerCase().includes("high")) {
      return b.risk.toLowerCase().includes("high") ? 1 : -1;
    }
    return a.evidencePct - b.evidencePct;
  });

  return (
    <section className="rounded-sm bg-white p-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-zinc-400">Supplier Completion</p>
          <h2 className="mt-2 text-3xl font-medium tracking-tighter">Evidence readiness by supplier</h2>
          <p className="mt-2 max-w-2xl text-sm font-medium text-zinc-500">
            Real-time completion, missing evidence, overdue portal requests, and risk-ranked suppliers — all from workspace records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-zinc-500">
          <Pill label="Suppliers" value={totals.suppliers.toLocaleString()} />
          <Pill label="Avg completion" value={`${totals.averageCompletion}%`} tone="positive" />
          <Pill label="High risk" value={totals.highRisk.toLocaleString()} tone={totals.highRisk > 0 ? "warning" : "neutral"} />
          <Pill label="Overdue requests" value={totals.overdueRequests.toLocaleString()} tone={totals.overdueRequests > 0 ? "danger" : "neutral"} />
        </div>
      </header>
      <div className="mt-6 grid gap-3">
        {sorted.slice(0, 12).map((row, index) => (
          <motion.article
            key={row.supplierId}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.03 }}
            className="grid gap-3 rounded-sm border border-zinc-100 p-4 text-sm font-medium md:grid-cols-12 md:items-center"
          >
            <div className="md:col-span-3">
              <p className="text-xs font-black uppercase tracking-wider text-zinc-300">{row.supplierId}</p>
              <h3 className="mt-1 text-lg font-medium tracking-tighter text-zinc-950">{row.supplierName}</h3>
              <p className="mt-1 text-xs text-zinc-500">{row.country} · {row.commodity}</p>
            </div>
            <div className="md:col-span-3">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                <span>Evidence</span>
                <span className="font-black text-zinc-950">{row.evidencePct}%</span>
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-zinc-100">
                <div className="h-full rounded-full bg-green-700 transition-all duration-700" style={{ width: `${row.evidencePct}%` }} />
              </div>
            </div>
            <div className="md:col-span-2 text-xs font-medium text-zinc-500">
              <p>Plots <span className="font-black text-zinc-950">{row.plotCount}</span></p>
              <p>Documents <span className="font-black text-zinc-950">{row.documentCount}</span></p>
            </div>
            <div className="md:col-span-2 text-xs font-medium">
              <RiskBadge risk={row.risk} />
              <p className="mt-1 text-zinc-500">Updated {row.lastUpdated.slice(0, 10)}</p>
            </div>
            <div className="md:col-span-2 text-xs font-medium text-zinc-500">
              {row.overduePortalRequests > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-red-700">
                  <AlertTriangle className="size-3" /> {row.overduePortalRequests} overdue
                </span>
              ) : row.openPortalRequests > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-amber-700">
                  <Clock className="size-3" /> {row.openPortalRequests} pending
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-green-200 bg-green-50 px-3 py-1 text-green-700">
                  <CheckCircle2 className="size-3" /> On track
                </span>
              )}
            </div>
          </motion.article>
        ))}
        {!sorted.length && (
          <p className="border-t border-zinc-100 py-4 text-sm font-medium text-zinc-500">
            No suppliers yet. Add suppliers to populate the completion dashboard.
          </p>
        )}
      </div>
    </section>
  );
}

function Pill({ label, value, tone = "neutral" }: { label: string; value: string; tone?: "neutral" | "positive" | "warning" | "danger" }) {
  const toneClass = tone === "danger"
    ? "border-red-200 bg-red-50 text-red-700"
    : tone === "warning"
      ? "border-amber-200 bg-amber-50 text-amber-700"
      : tone === "positive"
        ? "border-green-200 bg-green-50 text-green-800"
        : "border-zinc-200 bg-zinc-50 text-zinc-700";
  return (
    <span className={`rounded-full border px-3 py-1 ${toneClass}`}>
      <span className="text-[10px] uppercase tracking-wider opacity-60">{label}</span>{" "}
      <span className="font-black">{value}</span>
    </span>
  );
}

function RiskBadge({ risk }: { risk: string }) {
  const normalized = risk.toLowerCase();
  if (normalized.includes("high")) return <span className="rounded-full border border-red-300 bg-red-50 px-2 py-0.5 text-red-700">High risk</span>;
  if (normalized.includes("medium")) return <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-amber-700">Medium risk</span>;
  if (normalized.includes("unassessed")) return <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-zinc-500">Unassessed</span>;
  return <span className="rounded-full border border-green-300 bg-green-50 px-2 py-0.5 text-green-700">Low risk</span>;
}