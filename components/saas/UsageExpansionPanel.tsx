"use client";

import { useEffect, useState } from "react";
import { Loader2, Sparkles, AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";
import { LiveStream } from "@/hooks/useLiveStream";
import { cn } from "@/lib/utils";

type UsageWarning = {
  key: string;
  label: string;
  used: number;
  limit: number;
  ratio: number;
  severity: "warning" | "critical" | "blocked";
  upgradeHint: string;
};type UsageStatus = {
  planId: string;
  planName: string;
  subscriptionStatus: string;
  warnings: UsageWarning[];
  projectedOveragePct: number;
};

const ICONS = {
  warning: AlertTriangle,
  critical: ShieldAlert,
  blocked: ShieldAlert,
};

const TONES = {
  warning: "border-amber-300 bg-amber-50 text-amber-900",
  critical: "border-red-300 bg-red-50 text-red-900",
  blocked: "border-red-500 bg-red-950 text-white",
};

export function UsageExpansionPanel({ initial }: { initial: UsageStatus }) {
  const [status, setStatus] = useState<UsageStatus>(initial);
  const { connected, lastEvent } = LiveStream({ enabled: true });

  useEffect(() => {
    if (!lastEvent) return;
    if (lastEvent.type === "usage.warning" || lastEvent.type === "subscription.changed") {
      void refresh();
    }
  }, [lastEvent]);

  async function refresh() {
    const response = await fetch("/api/usage/status", { cache: "no-store" });
    if (!response.ok) return;
    const data = (await response.json()) as UsageStatus;
    setStatus(data);
  }

  const topWarning = status.warnings[0];
  const showBanner = !!topWarning;

  return (
    <div className="space-y-4">
      {showBanner && topWarning && (
        <div className={cn("rounded-sm border p-4", TONES[topWarning.severity])}>
          <div className="flex items-start gap-3">
            {(() => {
              const Icon = ICONS[topWarning.severity];
              return <Icon className="mt-0.5 size-5 shrink-0" />;
            })()}
            <div className="flex-1">
              <p className="text-sm font-medium leading-relaxed">
                {topWarning.label}: {topWarning.used.toLocaleString("en")} / {topWarning.limit.toLocaleString("en")} ({Math.round(topWarning.ratio * 100)}%)
              </p>
              <p className="mt-1 text-xs opacity-80">{topWarning.upgradeHint}</p>
            </div>
            <a
              href="/billing"
              className="rounded-full bg-white px-4 py-2 text-xs font-black uppercase tracking-wider text-zinc-950 transition-all hover:-translate-y-0.5"
            >
              Expand
            </a>
          </div>
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {status.warnings.length === 0 ? (
          <div className="col-span-full flex items-center gap-3 rounded-sm bg-green-950 p-4 text-white">
            <CheckCircle2 className="size-5 text-green-200" />
            <p className="text-sm font-medium">
              All usage is within {status.planName} plan limits. {connected ? "Live." : "Connecting…"}
            </p>
          </div>
        ) : (
          status.warnings.map((warning) => {
            const Icon = ICONS[warning.severity];
            return (
              <div
                key={warning.key}
                className={cn(
                  "flex items-start gap-3 rounded-sm border p-4",
                  warning.severity === "critical" && "border-red-300 bg-red-50",
                  warning.severity === "warning" && "border-amber-300 bg-amber-50",
                  warning.severity === "blocked" && "border-red-500 bg-red-950 text-white",
                )}
              >
                <Icon className="mt-0.5 size-4 shrink-0" />
                <div className="flex-1 text-sm">
                  <p className="font-medium">{warning.label}</p>
                  <p className="mt-1 text-xs opacity-80">
                    {warning.used.toLocaleString("en")} / {warning.limit.toLocaleString("en")} · {Math.round(warning.ratio * 100)}%
                  </p>
                </div>
              </div>
            );
          })
        )}
        {status.projectedOveragePct > 0 && (
          <div className="flex items-start gap-3 rounded-sm border border-zinc-200 bg-white p-4">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-green-700" />
            <div className="flex-1 text-sm">
              <p className="font-medium text-zinc-950">Projected overage</p>
              <p className="mt-1 text-xs font-medium text-zinc-500">
                {status.projectedOveragePct}% of the highest-used quota this period.
              </p>
            </div>
          </div>
        )}
      </div>
      <p className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-400">
        {connected ? (
          <>
            <span className="size-2 rounded-full bg-green-500" /> Live channel connected
          </>
        ) : (
          <>
            <Loader2 className="size-3 animate-spin" /> Reconnecting…
          </>
        )}
      </p>
    </div>
  );
}
