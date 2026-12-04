"use client";

import { motion } from "framer-motion";
import { CheckCircle2, Clock, FileText, MessageCircle, XCircle } from "lucide-react";
import type { CollaborationRow } from "@/lib/operations-dashboards";

type Props = {
  rows: CollaborationRow[];
  totals: { active: number; awaitingDecision: number; completed: number; overdue: number };
};

export function BuyerCollaborationWorkspace({ rows, totals }: Props) {
  return (
    <section className="rounded-sm bg-white p-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-zinc-400">Buyer & Auditor Collaboration</p>
          <h2 className="mt-2 text-3xl font-medium tracking-tighter">Shared review portal activity</h2>
          <p className="mt-2 max-w-2xl text-sm font-medium text-zinc-500">
            Live review packets, approval history, comment threads, and decision timeline — persisted for every workspace.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-xs font-medium text-zinc-500">
          <Pill label="Active" value={totals.active.toLocaleString("en")} tone="positive" />
          <Pill label="Awaiting decision" value={totals.awaitingDecision.toLocaleString("en")} tone="warning" />
          <Pill label="Overdue" value={totals.overdue.toLocaleString("en")} tone={totals.overdue > 0 ? "danger" : "neutral"} />
        </div>
      </header>
      <div className="mt-6 grid gap-3">
        {rows.slice(0, 10).map((row, index) => (
          <motion.article
            key={row.packetId}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.03 }}
            className="grid gap-3 rounded-sm border border-zinc-100 p-4 text-sm font-medium md:grid-cols-12 md:items-center"
          >
            <div className="md:col-span-4">
              <p className="text-xs font-black uppercase tracking-wider text-zinc-300">{row.audienceRole}</p>
              <h3 className="mt-1 text-lg font-medium tracking-tighter text-zinc-950">{row.title}</h3>
              <p className="mt-1 text-xs text-zinc-500">{row.recipientEmail}</p>
            </div>
            <div className="md:col-span-3 flex flex-wrap items-center gap-2">
              <StatusPill status={row.status} reviewStatus={row.reviewStatus} decision={row.decision} />
            </div>
            <div className="md:col-span-2 flex flex-wrap items-center gap-3 text-xs font-medium text-zinc-500">
              <span className="inline-flex items-center gap-1"><MessageCircle className="size-3" /> {row.commentCount} comments</span>
              <span className="inline-flex items-center gap-1"><FileText className="size-3" /> {row.historyCount} events</span>
            </div>
            <div className="md:col-span-3 text-right text-xs font-medium text-zinc-500">
              <p>Created {row.createdAt.slice(0, 10)}</p>
              <p>Expires {row.expiresAt.slice(0, 10)}</p>
              {row.submittedAt && <p>Submitted {row.submittedAt.slice(0, 10)}</p>}
            </div>
          </motion.article>
        ))}
        {!rows.length && (
          <p className="border-t border-zinc-100 py-4 text-sm font-medium text-zinc-500">
            No review packets have been created. Use the Reports page to send one to a buyer or auditor.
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

function StatusPill({ status, reviewStatus, decision }: { status: string; reviewStatus: string; decision: string | null }) {
  if (reviewStatus === "submitted" && decision === "approved") {
    return <span className="inline-flex items-center gap-1 rounded-full border border-green-300 bg-green-50 px-3 py-1 text-green-700"><CheckCircle2 className="size-3" /> Approved</span>;
  }
  if (reviewStatus === "submitted" && decision === "approved_with_notes") {
    return <span className="inline-flex items-center gap-1 rounded-full border border-green-200 bg-green-50 px-3 py-1 text-green-700"><CheckCircle2 className="size-3" /> Approved with notes</span>;
  }
  if (reviewStatus === "submitted" && decision === "rejected") {
    return <span className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-red-50 px-3 py-1 text-red-700"><XCircle className="size-3" /> Rejected</span>;
  }
  if (reviewStatus === "submitted" && decision === "changes_requested") {
    return <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-amber-700"><Clock className="size-3" /> Changes requested</span>;
  }
  if (status === "active") {
    return <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-zinc-600"><Clock className="size-3" /> Awaiting reviewer</span>;
  }
  return <span className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-zinc-600">{reviewStatus}</span>;
}