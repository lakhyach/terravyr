/**
 * Next Best Actions panel — renders the prioritized, impact-quantified action
 * list from the Workflow Assistant engine. Server component; all data is real.
 */
import Link from "next/link";
import { ArrowUpRight, Sparkles } from "lucide-react";
import type { NextBestAction, ActionImpact } from "@/lib/workflow-assistant";

const IMPACT_STYLE: Record<ActionImpact, string> = {
  high: "bg-red-50 text-red-700 border-red-200",
  medium: "bg-amber-50 text-amber-700 border-amber-200",
  low: "bg-zinc-50 text-zinc-600 border-zinc-200",
};

export function NextBestActions({ actions }: { actions: NextBestAction[] }) {
  if (actions.length === 0) {
    return (
      <section className="rounded-sm border border-green-200 bg-green-50 p-6">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-green-700" />
          <h2 className="text-base font-semibold text-green-900">You&apos;re all caught up</h2>
        </div>
        <p className="mt-1 text-sm text-green-700">
          No outstanding compliance actions. Keep evidence current as the EUDR deadline approaches.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-sm border border-zinc-100 bg-white p-6 shadow-sm">
      <div className="mb-1 flex items-center gap-2">
        <Sparkles className="size-4 text-green-700" />
        <h2 className="text-base font-semibold text-zinc-900">Next best actions</h2>
      </div>
      <p className="mb-5 text-sm text-zinc-500">
        AI-prioritized steps to advance EUDR readiness, ranked by compliance impact — generated from your live workspace data.
      </p>
      <ol className="grid gap-3">
        {actions.map((action, index) => (
          <li key={action.id}>
            <Link
              href={action.href}
              className="group flex items-center gap-4 rounded-xl border border-zinc-100 bg-white p-4 transition-all hover:border-green-200 hover:bg-green-50/40"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-bold text-white">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-zinc-900">{action.title}</p>
                  <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${IMPACT_STYLE[action.impact]}`}>
                    {action.impact} impact
                  </span>
                  {action.estimatedReadinessGain > 0 && (
                    <span className="rounded border border-green-200 bg-green-50 px-1.5 py-0.5 text-[10px] font-semibold text-green-700">
                      +{action.estimatedReadinessGain}% readiness
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-xs text-zinc-500">{action.description}</p>
              </div>
              <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-zinc-400 group-hover:text-green-700">
                {action.cta}
                <ArrowUpRight className="size-3.5" />
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
