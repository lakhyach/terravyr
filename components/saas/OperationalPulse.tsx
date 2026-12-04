"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  FileCheck2,
  Flame,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { LiveStream } from "@/hooks/useLiveStream";
import { cn } from "@/lib/utils";

export type OperationalPulseProps = {
  initial: {
    evidenceAgeDays: { p50: number; p90: number; oldestDays: number };
    auditPackAgeDays: { p50: number; oldestDays: number };
    overduePortalRequests: number;
    pendingReviewPackets: number;
    recentAiJobs: Array<{ id: string; type: string; model: string; confidence: number; createdAt: string }>;
    complianceAlerts: Array<{ id: string; title: string; severity: "warning" | "critical"; detail: string }>;
    bottlenecks: Array<{ label: string; value: string; tone: "warning" | "critical" | "ok" }>;
  };
};

const ICONS = {
  warning: AlertTriangle,
  critical: AlertTriangle,
  ok: CheckCircle2,
} as const;

export function OperationalPulse({ initial }: OperationalPulseProps) {
  const [pulse, setPulse] = useState(initial);
  const { connected } = LiveStream({ enabled: true });

  useEffect(() => {
    let cancelled = false;
    async function refresh() {
      try {
        const res = await fetch("/api/dashboard/operational-pulse", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as OperationalPulseProps["initial"];
        if (!cancelled) setPulse(data);
      } catch {
        // ignore
      }
    }
    const id = window.setInterval(refresh, 25_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  const aiJobs = pulse.recentAiJobs.slice(0, 6);
  const bottlenecks = pulse.bottlenecks;
  const alerts = pulse.complianceAlerts;

  return (
    <section className="rounded-sm bg-white p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-zinc-400">Operational pulse</p>
          <h2 className="mt-2 text-3xl font-medium tracking-tighter">Live workspace health</h2>
          <p className="mt-2 max-w-2xl text-sm font-medium text-zinc-500">
            Evidence freshness, audit-pack age, AI activity, and review-queue depth — all from
            real workspace records, refreshed every 25s and via SSE.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-400">
          <span
            className={cn(
              "size-2 rounded-full",
              connected ? "bg-green-500" : "bg-amber-400",
            )}
          />
          {connected ? "Live · SSE" : "Polling · 25s"}
        </div>
      </div>

      <div className="mt-6 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          icon={Clock}
          label="Evidence freshness · p50"
          value={`${pulse.evidenceAgeDays.p50.toFixed(1)} d`}
          detail={`Oldest ${pulse.evidenceAgeDays.oldestDays.toFixed(0)} d · p90 ${pulse.evidenceAgeDays.p90.toFixed(1)} d`}
        />
        <KpiCard
          icon={FileCheck2}
          label="Audit packs · median age"
          value={`${pulse.auditPackAgeDays.p50.toFixed(1)} d`}
          detail={`Oldest ${pulse.auditPackAgeDays.oldestDays.toFixed(0)} d since generation`}
        />
        <KpiCard
          icon={Send}
          label="Overdue portal requests"
          value={pulse.overduePortalRequests.toLocaleString("en")}
          detail="Suppliers past their evidence deadline"
          tone={pulse.overduePortalRequests > 0 ? "warning" : "ok"}
        />
        <KpiCard
          icon={MessageCircle}
          label="Pending review decisions"
          value={pulse.pendingReviewPackets.toLocaleString("en")}
          detail="Review packets awaiting buyer or auditor reply"
          tone={pulse.pendingReviewPackets > 0 ? "warning" : "ok"}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-12">
        <div className="rounded-sm bg-zinc-50 p-5 xl:col-span-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-black uppercase tracking-wider text-zinc-400">Recent AI actions</p>
            <Bot className="size-4 text-green-700" />
          </div>
          <div className="mt-4 grid gap-2">
            {aiJobs.length ? (
              aiJobs.map((job, index) => (
                <motion.div
                  key={job.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.04 }}
                  className="grid grid-cols-[1fr_auto_auto] items-center gap-3 rounded-sm bg-white p-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-950">{job.type}</p>
                    <p className="text-[11px] font-medium text-zinc-500">
                      {job.model} · {new Date(job.createdAt).toISOString().slice(0, 16).replace("T", " ")}
                    </p>
                  </div>
                  <span className="rounded-full bg-green-100 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-green-800">
                    {Math.round(job.confidence)}%
                  </span>
                </motion.div>
              ))
            ) : (
              <p className="rounded-sm bg-white p-3 text-sm font-medium text-zinc-500">
                AI jobs will appear here after extractions, summarisations, or searches.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-sm bg-zinc-50 p-5 xl:col-span-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-black uppercase tracking-wider text-zinc-400">Operational bottlenecks</p>
            <Flame className="size-4 text-amber-700" />
          </div>
          <div className="mt-4 grid gap-2">
            {bottlenecks.length ? (
              bottlenecks.map((item) => {
                const Icon = ICONS[item.tone];
                const toneClass =
                  item.tone === "critical"
                    ? "border-red-200 bg-red-50 text-red-800"
                    : item.tone === "warning"
                      ? "border-amber-200 bg-amber-50 text-amber-800"
                      : "border-green-200 bg-green-50 text-green-800";
                return (
                  <div
                    key={item.label}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-sm border p-3 text-sm",
                      toneClass,
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <Icon className="size-4" />
                      <span className="font-medium">{item.label}</span>
                    </div>
                    <span className="font-black tabular-nums">{item.value}</span>
                  </div>
                );
              })
            ) : (
              <p className="rounded-sm bg-white p-3 text-sm font-medium text-zinc-500">
                No active bottlenecks. Keep monitoring.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-sm bg-zinc-50 p-5 xl:col-span-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-black uppercase tracking-wider text-zinc-400">Compliance alerts</p>
            <ShieldCheck className="size-4 text-green-700" />
          </div>
          <div className="mt-4 grid gap-2">
            {alerts.length ? (
              alerts.map((alert) => (
                <div
                  key={alert.id}
                  className={cn(
                    "rounded-sm border p-3 text-sm",
                    alert.severity === "critical"
                      ? "border-red-200 bg-red-50 text-red-800"
                      : "border-amber-200 bg-amber-50 text-amber-800",
                  )}
                >
                  <p className="font-medium">{alert.title}</p>
                  <p className="mt-1 text-xs">{alert.detail}</p>
                </div>
              ))
            ) : (
              <p className="flex items-start gap-2 rounded-sm bg-white p-3 text-sm font-medium text-green-800">
                <CheckCircle2 className="size-4 text-green-700" />
                No outstanding compliance alerts.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  detail,
  tone = "neutral",
}: {
  icon: typeof Clock;
  label: string;
  value: string;
  detail: string;
  tone?: "ok" | "warning" | "neutral";
}) {
  const toneClass =
    tone === "warning"
      ? "border-amber-200 bg-amber-50"
      : tone === "ok"
        ? "border-green-200 bg-green-50"
        : "border-zinc-200 bg-white";
  return (
    <div className={cn("rounded-sm border p-5", toneClass)}>
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-black uppercase tracking-[0.16em] text-zinc-400">{label}</p>
        <Icon className="size-4 text-zinc-500" />
      </div>
      <p className="mt-4 space-font text-3xl tracking-tighter tabular-nums">{value}</p>
      <p className="mt-2 text-xs font-medium text-zinc-500">{detail}</p>
    </div>
  );
}
