import type { Metadata } from "next";
import { PublicCard, PublicShell } from "@/components/saas/PublicPages";

export const metadata: Metadata = {
  title: "Terravyr Implementation Concept",
  description: "Illustrative implementation approach for evaluating supplier evidence workflows. No services are currently offered.",
};

export default function ServicesPage() {
  const rollout = [
    ["Week 1", "Import supplier records, define document taxonomy, map buyer evidence templates, and identify missing data by origin."],
    ["Week 2", "Configure AI extraction, reviewer thresholds, audit-pack templates, webhook destinations, and operating rituals."],
    ["Week 3+", "Review evidence health, train corridor owners, tune workflows, and expand into additional commodities or buyers."],
  ];

  return (
    <PublicShell
      eyebrow="Illustrative service concept"
      title="A possible implementation approach."
      copy="Terravyr is a portfolio-stage prototype. The activities below describe a possible future pilot, not services currently offered or a commitment to deliver production workflows."
    >
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        <PublicCard title="Supplier import" body="Clean supplier lists, map commodities, verify regions, and create workspace-ready onboarding segments." />
        <PublicCard title="Evidence architecture" body="Define document types, confidence thresholds, reviewer queues, and audit-pack export templates." />
        <PublicCard title="API integration" body="Connect ERP, procurement, ESG, and warehouse systems through signed webhooks and scoped API keys." />
        <PublicCard title="Compliance operations" body="Run weekly missing-evidence reviews, risk triage, export readiness, and stakeholder reporting rituals." />
      </div>
      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-sm text-zinc-400">Implementation path</p>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {rollout.map(([title, body]) => (
            <article key={title} className="rounded-sm bg-zinc-50 p-5">
              <h2 className="space-font text-5xl tracking-tighter text-green-900">{title}</h2>
              <p className="mt-5 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
            </article>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}
