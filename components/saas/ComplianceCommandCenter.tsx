"use client";

import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Clock, FileCheck2, ShieldCheck } from "lucide-react";

type Deadline = { label: string; dueAt: string; status: "pending" | "completed" | "overdue" };

type Totals = {
  evidenceGaps: number;
  exportReadiness: number;
  auditReadiness: number;
  upcomingDeadlines: number;
};

type Props = {
  totals: Totals;
  deadlines: Deadline[];
};

export function ComplianceCommandCenter({ totals, deadlines }: Props) {
  return (
    <section className="rounded-sm bg-white p-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-zinc-400">Compliance Command Center</p>
          <h2 className="mt-2 text-3xl font-medium tracking-tighter">Deadlines, gaps, and audit readiness</h2>
          <p className="mt-2 max-w-2xl text-sm font-medium text-zinc-500">
            Computed from live evidence, plots, reports, and portal requests. Every metric derives from a real workspace record.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-xs font-medium text-zinc-500">
          <Pill label="Evidence gaps" value={totals.evidenceGaps.toLocaleString("en")} tone={totals.evidenceGaps > 0 ? "warning" : "positive"} icon={<AlertTriangle className="size-3" />} />
          <Pill label="Export readiness" value={`${totals.exportReadiness}%`} tone={totals.exportReadiness >= 80 ? "positive" : "warning"} icon={<FileCheck2 className="size-3" />} />
          <Pill label="Audit readiness" value={`${totals.auditReadiness}%`} tone={totals.auditReadiness >= 80 ? "positive" : "warning"} icon={<ShieldCheck className="size-3" />} />
          <Pill label="Upcoming deadlines" value={totals.upcomingDeadlines.toLocaleString("en")} tone={totals.upcomingDeadlines > 0 ? "warning" : "neutral"} icon={<Clock className="size-3" />} />
        </div>
      </header>

      <div className="mt-6 grid gap-3">
        {deadlines.slice(0, 8).map((deadline, index) => (
          <motion.div
            key={`${deadline.label}-${deadline.dueAt}-${index}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.04 }}
            className="grid gap-3 rounded-sm border border-zinc-100 p-4 text-sm font-medium md:grid-cols-12 md:items-center"
          >
            <div className="md:col-span-5 text-zinc-950">{deadline.label}</div>
            <div className="md:col-span-3 text-xs font-medium text-zinc-500">Due {deadline.dueAt.slice(0, 10)}</div>
            <div className="md:col-span-4">
              <DeadlineBadge status={deadline.status} />
            </div>
          </motion.div>
        ))}
        {!deadlines.length && (
          <p className="rounded-sm border border-green-200 bg-green-50 p-4 text-sm font-medium text-green-800">
            <CheckCircle2 className="mr-2 inline size-4" /> No outstanding compliance deadlines. Workspace is in a good state.
          </p>
        )}
      </div>
    </section>
  );
}

function Pill({ label, value, tone = "neutral", icon }: { label: string; value: string; tone?: "neutral" | "positive" | "warning" | "danger"; icon?: React.ReactNode }) {
  const toneClass = tone === "danger"
    ? "border-red-200 bg-red-50 text-red-700"
    : tone === "warning"
      ? "border-amber-200 bg-amber-50 text-amber-700"
      : tone === "positive"
        ? "border-green-200 bg-green-50 text-green-800"
        : "border-zinc-200 bg-zinc-50 text-zinc-700";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 ${toneClass}`}>
      {icon}
      <span className="text-[10px] uppercase tracking-wider opacity-60">{label}</span>
      <span className="font-black">{value}</span>
    </span>
  );
}

function DeadlineBadge({ status }: { status: Deadline["status"] }) {
  if (status === "overdue") {
    return <span className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-red-50 px-3 py-1 text-xs font-medium text-red-700"><AlertTriangle className="size-3" /> Overdue</span>;
  }
  if (status === "completed") {
    return <span className="inline-flex items-center gap-1 rounded-full border border-green-300 bg-green-50 px-3 py-1 text-xs font-medium text-green-700"><CheckCircle2 className="size-3" /> Completed</span>;
  }
  return <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700"><Clock className="size-3" /> Pending</span>;
}