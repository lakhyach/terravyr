"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  Send,
  Sparkles,
  Truck,
} from "lucide-react";
import { LiveStream } from "@/hooks/useLiveStream";
import type { TradeFeedEvent, TradeFeedSnapshot } from "@/lib/live-feed";
import { cn } from "@/lib/utils";

const TYPE_META: Record<TradeFeedEvent["type"], { icon: typeof Activity; tone: string; ring: string }> = {
  supplier: { icon: FileText, tone: "text-zinc-300", ring: "border-zinc-800" },
  evidence: { icon: FileCheck2, tone: "text-zinc-300", ring: "border-zinc-800" },
  review: { icon: CheckCircle2, tone: "text-zinc-300", ring: "border-zinc-800" },
  audit: { icon: FileCheck2, tone: "text-zinc-300", ring: "border-zinc-800" },
  export: { icon: Truck, tone: "text-zinc-300", ring: "border-zinc-800" },
  portal: { icon: Send, tone: "text-zinc-300", ring: "border-zinc-800" },
  ai: { icon: Bot, tone: "text-zinc-300", ring: "border-zinc-800" },
};

export function LiveTradeFeed({
  initial,
  variant = "wide",
}: {
  initial: TradeFeedSnapshot;
  variant?: "wide" | "compact";
}) {
  const [snapshot, setSnapshot] = useState<TradeFeedSnapshot>(initial);
  const { connected } = LiveStream({ enabled: true });

  useEffect(() => {
    let cancelled = false;
    async function refresh() {
      try {
        const res = await fetch("/api/dashboard/live-feed", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as TradeFeedSnapshot;
        if (!cancelled) setSnapshot(data);
      } catch {
        // ignore
      }
    }
    const id = window.setInterval(refresh, 20_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  if (variant === "compact") {
    const events = snapshot.events.slice(0, 6);
    const queueItems = [
      ["Running", snapshot.aiQueue.running],
      ["Completed", snapshot.aiQueue.completed],
      ["Failed", snapshot.aiQueue.failed],
    ] as const;
    const complianceItems = [
      ["Overdue suppliers", snapshot.compliance.overdueSuppliers, "warning"],
      ["Missing evidence", snapshot.compliance.missingEvidence, "neutral"],
      ["Expiring reviews", snapshot.compliance.expiringReviews, "neutral"],
    ] as const;

    return (
      <section className="operational-gap-stack rounded-sm border border-zinc-800 bg-zinc-950 p-5 text-white">
        <header className="flex flex-wrap items-end justify-between gap-3 border-b border-zinc-800 pb-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">
              Live trade feed
            </p>
            <h3 className="mt-2 text-2xl font-medium tracking-tighter text-white">
              Operations filling the evidence lane
            </h3>
          </div>
          <span
            className={cn(
              "flex items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-black uppercase tracking-[0.18em]",
              connected
                ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-200"
                : "border-zinc-700 bg-zinc-900 text-zinc-400",
            )}
          >
            <span className={cn("size-1.5 rounded-full", connected ? "bg-emerald-300" : "bg-zinc-500")} />
            {connected ? "Live" : "Polling"}
          </span>
        </header>

        <div className="mt-4 grid gap-2">
          {events.length ? (
            events.map((event, index) => {
              const meta = TYPE_META[event.type];
              const Icon = meta.icon;
              return (
                <motion.div
                  key={event.id}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.035 }}
                  className="grid grid-cols-[32px_1fr_auto] items-center gap-3 rounded-sm border border-zinc-800 bg-zinc-900/72 p-3"
                >
                  <span className="flex size-8 items-center justify-center rounded-sm border border-zinc-700 bg-black">
                    <Icon className={cn("size-3.5", event.tone === "success" ? "text-emerald-300" : event.tone === "warning" ? "text-amber-300" : "text-zinc-300")} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-zinc-100">{event.message}</p>
                    <p className="truncate text-[11px] font-medium text-zinc-500">{event.detail || event.actor}</p>
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-zinc-500">
                    {new Date(event.timestamp).toISOString().slice(11, 16)}
                  </span>
                </motion.div>
              );
            })
          ) : (
            <p className="rounded-sm border border-zinc-800 bg-zinc-900 p-3 text-sm font-medium text-zinc-400">
              0 live events recorded in the last seven days.
            </p>
          )}
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className="rounded-sm border border-zinc-800 bg-black p-4">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">
              AI processing queue
            </p>
            <div className="mt-4 grid gap-2">
              {queueItems.map(([label, value]) => (
                <div key={label} className="flex items-center justify-between border-t border-zinc-900 pt-2">
                  <span className="text-xs font-medium text-zinc-500">{label}</span>
                  <span className="space-font text-2xl text-white">{value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-sm border border-zinc-800 bg-black p-4">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">
              Compliance alerts
            </p>
            <div className="mt-4 grid gap-2">
              {complianceItems.map(([label, value, tone]) => (
                <div key={label} className="flex items-center justify-between border-t border-zinc-900 pt-2">
                  <span className="text-xs font-medium text-zinc-500">{label}</span>
                  <span className={cn("space-font text-2xl", tone === "warning" && value > 0 ? "text-amber-300" : "text-white")}>
                    {value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-3 rounded-sm border border-zinc-800 bg-black p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">
                Revenue signals
              </p>
              <p className="mt-2 text-sm font-bold text-zinc-100">
                {snapshot.revenue.planName === "Trial" ? "Free Trial" : snapshot.revenue.planName} · {snapshot.revenue.subscriptionStatus === "trialing" ? "Trial Active" : snapshot.revenue.subscriptionStatus === "active" ? "Active" : snapshot.revenue.subscriptionStatus}
              </p>
              <p className="mt-1 text-xs font-medium text-zinc-500">{snapshot.revenue.projectedUpgrade}</p>
            </div>
            <span className="space-font text-3xl text-white">{snapshot.revenue.usagePct}%</span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full rounded-full bg-emerald-300 transition-all duration-1000"
              style={{ width: `${Math.max(2, Math.min(100, snapshot.revenue.usagePct))}%` }}
            />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-12">
      <div className="rounded-sm border border-zinc-200 bg-white p-5 xl:col-span-5">
        <header className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">
              Live trade feed
            </p>
            <h3 className="mt-2 text-xl font-medium tracking-tighter text-zinc-950">
              Real-time workspace events
            </h3>
          </div>
          <span
            className={cn(
              "flex items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-black uppercase tracking-[0.18em]",
              connected
                ? "border-zinc-950 bg-zinc-950 text-white"
                : "border-zinc-200 bg-zinc-50 text-zinc-500",
            )}
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                connected ? "bg-emerald-400" : "bg-zinc-400",
              )}
            />
            {connected ? "Live" : "Polling 20s"}
          </span>
        </header>
        <div className="mt-5 grid gap-2">
          {snapshot.events.length ? (
            snapshot.events.map((event, index) => {
              const meta = TYPE_META[event.type];
              const Icon = meta.icon;
              return (
                <motion.div
                  key={event.id}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.04 }}
                  className={cn(
                    "flex items-start gap-3 rounded-sm border p-3",
                    event.tone === "success"
                      ? "border-emerald-200 bg-emerald-50/40"
                      : event.tone === "warning"
                        ? "border-amber-200 bg-amber-50/40"
                        : "border-zinc-200 bg-zinc-50/40",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-sm border",
                      meta.ring,
                      "bg-white",
                    )}
                  >
                    <Icon className={cn("size-3.5", meta.tone)} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-zinc-950">{event.message}</p>
                    <p className="truncate text-[11px] font-medium text-zinc-500">{event.detail}</p>
                  </div>
                  <span className="shrink-0 text-[10px] font-black uppercase tracking-wider text-zinc-400">
                    {new Date(event.timestamp).toISOString().slice(11, 16)}
                  </span>
                </motion.div>
              );
            })
          ) : (
            <p className="rounded-sm border border-zinc-200 bg-zinc-50 p-4 text-sm font-medium text-zinc-500">
              Live events appear here as suppliers submit evidence, reviews are approved, audits
              are generated, exports are signed, and AI jobs complete.
            </p>
          )}
        </div>
      </div>

      <div className="rounded-sm border border-zinc-200 bg-white p-5 xl:col-span-3">
        <header>
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">
            AI processing queue
          </p>
          <h3 className="mt-2 text-xl font-medium tracking-tighter text-zinc-950">AI jobs</h3>
        </header>
        <div className="mt-5 grid gap-3">
          <div className="flex items-center justify-between rounded-sm border border-zinc-200 bg-zinc-50 p-3">
            <span className="text-xs font-medium text-zinc-500">Running</span>
            <span className="space-font text-2xl text-zinc-950">{snapshot.aiQueue.running}</span>
          </div>
          <div className="flex items-center justify-between rounded-sm border border-zinc-200 bg-zinc-50 p-3">
            <span className="text-xs font-medium text-zinc-500">Completed</span>
            <span className="space-font text-2xl text-zinc-950">{snapshot.aiQueue.completed}</span>
          </div>
          <div className="flex items-center justify-between rounded-sm border border-zinc-200 bg-zinc-50 p-3">
            <span className="text-xs font-medium text-zinc-500">Failed</span>
            <span
              className={cn(
                "space-font text-2xl",
                snapshot.aiQueue.failed > 0 ? "text-amber-700" : "text-zinc-950",
              )}
            >
              {snapshot.aiQueue.failed}
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-sm border border-zinc-200 bg-white p-5 xl:col-span-4">
        <header>
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">
            Compliance alerts
          </p>
          <h3 className="mt-2 text-xl font-medium tracking-tighter text-zinc-950">Operational risks</h3>
        </header>
        <div className="mt-5 grid gap-3">
          <div className="flex items-center justify-between rounded-sm border border-zinc-200 bg-zinc-50 p-3">
            <span className="flex items-center gap-2 text-sm font-medium text-zinc-700">
              <AlertTriangle className="size-4 text-amber-700" /> Overdue suppliers
            </span>
            <span className="space-font text-xl text-zinc-950">{snapshot.compliance.overdueSuppliers}</span>
          </div>
          <div className="flex items-center justify-between rounded-sm border border-zinc-200 bg-zinc-50 p-3">
            <span className="flex items-center gap-2 text-sm font-medium text-zinc-700">
              <FileText className="size-4 text-zinc-500" /> Missing evidence
            </span>
            <span className="space-font text-xl text-zinc-950">{snapshot.compliance.missingEvidence}</span>
          </div>
          <div className="flex items-center justify-between rounded-sm border border-zinc-200 bg-zinc-50 p-3">
            <span className="flex items-center gap-2 text-sm font-medium text-zinc-700">
              <Clock className="size-4 text-zinc-500" /> Expiring reviews
            </span>
            <span className="space-font text-xl text-zinc-950">{snapshot.compliance.expiringReviews}</span>
          </div>
        </div>
      </div>

      <div className="rounded-sm border border-zinc-200 bg-zinc-950 p-5 text-white xl:col-span-12">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">
              Revenue signals
            </p>
            <h3 className="mt-2 text-2xl font-medium tracking-tighter text-white">
              {snapshot.revenue.planName === "Trial" ? "Free Trial" : snapshot.revenue.planName}
            </h3>
            <p className="mt-1 text-sm font-medium text-zinc-400">
              {snapshot.revenue.subscriptionStatus === "trialing" ? "Trial active" : snapshot.revenue.subscriptionStatus === "active" ? "Subscription active" : snapshot.revenue.subscriptionStatus} · next step{" "}
              <span className="font-bold text-white">{snapshot.revenue.projectedUpgrade}</span>
            </p>
          </div>
          <span className="rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">
            {snapshot.revenue.usagePct}% of plan utilized
          </span>
        </header>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-white transition-all duration-1000"
            style={{ width: `${Math.max(2, Math.min(100, snapshot.revenue.usagePct))}%` }}
          />
        </div>
      </div>
    </section>
  );
}
