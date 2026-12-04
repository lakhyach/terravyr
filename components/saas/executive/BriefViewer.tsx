"use client";

import { useState } from "react";
import { Printer } from "lucide-react";
import type { ExecutiveBrief, BriefType } from "@/lib/executive-briefing";
import { formatDateTime } from "@/lib/labels";

const ORDER: BriefType[] = ["weekly", "monthly", "quarterly", "board", "investor", "compliance"];
const LABEL: Record<BriefType, string> = {
  weekly: "Weekly", monthly: "Monthly", quarterly: "Quarterly", board: "Board", investor: "Investor", compliance: "Compliance",
};

export function BriefViewer({ briefs }: { briefs: Record<string, ExecutiveBrief> }) {
  const available = ORDER.filter((t) => briefs[t]);
  const [active, setActive] = useState<BriefType>(available[0] ?? "weekly");
  const brief = briefs[active];

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap gap-1 rounded-full bg-zinc-100 p-1">
          {available.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setActive(t)}
              className={`rounded-full px-4 py-2 text-xs font-bold transition-all ${
                active === t ? "bg-zinc-900 text-white shadow" : "text-zinc-500 hover:text-zinc-800"
              }`}
            >
              {LABEL[t]}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-4 py-2 text-xs font-black uppercase tracking-wider text-zinc-700 transition hover:-translate-y-0.5"
        >
          <Printer className="size-4" /> Print / PDF
        </button>
      </div>

      {brief && (
        <article className="mx-auto max-w-3xl rounded-2xl border border-zinc-200/70 bg-white p-8 shadow-sm print:border-0 print:shadow-none">
          <header className="border-b border-zinc-100 pb-5">
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-green-700">Terravyr · {brief.title}</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-900">{brief.period}</h1>
            <p className="mt-3 text-sm leading-relaxed text-zinc-600">{brief.summary}</p>
            <p className="mt-2 text-[11px] text-zinc-400" suppressHydrationWarning>Generated {formatDateTime(brief.generatedAt)}</p>
          </header>

          <div className="mt-6 space-y-7">
            {brief.sections.map((s, i) => (
              <section key={i}>
                <h2 className="text-sm font-black uppercase tracking-[0.14em] text-zinc-400">{s.heading}</h2>
                {s.body && <p className="mt-2 text-sm leading-relaxed text-zinc-700">{s.body}</p>}
                {s.bullets && s.bullets.length > 0 && (
                  <ul className="mt-3 space-y-1.5">
                    {s.bullets.map((b, j) => (
                      <li key={j} className="flex items-start gap-2 text-sm text-zinc-600">
                        <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-green-600" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          <footer className="mt-8 border-t border-zinc-100 pt-4 text-[11px] text-zinc-400">
            Generated from live workspace data via the Terravyr unified insight layer. Figures are deterministic and traceable to workspace records.
          </footer>
        </article>
      )}
    </div>
  );
}
