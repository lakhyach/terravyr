import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PublicShell } from "@/components/saas/PublicPages";
import { caseStudies } from "@/lib/public-content";

export const metadata: Metadata = {
  alternates: { canonical: "/case-studies" },
  title: "Terravyr Workflow Scenarios | Supplier evidence operations",
  description: "Illustrative workflow scenarios, not customer case studies.",
};

const beforeAfter = [
  ["Evidence assembly", "Documents scattered across email, drives, and spreadsheets, rebuilt under every buyer request.", "One workspace graph where every supplier, plot, and document keeps provenance."],
  ["Review", "Manual, inconsistent checks with no record of who decided what.", "AI-surfaced gaps with confidence scores and an explicit, logged reviewer trail."],
  ["Buyer response", "Last-minute scrambles to prove legality before a shipment or audit.", "A controlled audit pack exported on demand, with version history."],
  ["Visibility", "Missing proof discovered only under deadline pressure.", "Readiness and risk visible weekly, before pressure arrives."],
];

const deploymentTimeline = [
  ["Discovery", "Scope the corridor, buyer requirements, supplier fields, and roles."],
  ["Import", "Load suppliers, plots, and existing documentation into the workspace."],
  ["Review", "Run AI extraction and the first reviewer pass to resolve gaps."],
  ["Export", "Generate the first controlled audit pack for the buyer or auditor."],
  ["Operate", "Establish a weekly readiness rhythm and renewal tracking."],
];

export default function CaseStudiesPage() {
  return (
    <PublicShell
      eyebrow="Illustrative workflow scenarios"
      title="Explore evidence workflows by supply chain."
      copy="These fictional scenarios show how the product is intended to work. They are not customer deployments, measured outcomes, or regulatory approvals. Demo records are illustrative."
      hideDepth
    >
      <div className="grid gap-6">
        {caseStudies.map((study) => (
          <article key={study.title} className="grid gap-6 rounded-sm bg-white p-7 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">{study.industry}</p>
              <h2 className="mt-6 text-5xl font-medium leading-[0.95] tracking-tighter">{study.title}</h2>
            </div>
            <div className="lg:col-span-8">
              <p className="space-font text-5xl tracking-tighter text-green-900">{study.result}</p>
              <p className="mt-8 text-sm font-medium leading-relaxed text-zinc-500">{study.summary}</p>
              <div className="mt-8 grid gap-3 md:grid-cols-3">
                {study.metrics.map((metric) => (
                  <p key={metric} className="rounded-sm bg-zinc-50 p-4 text-sm font-black uppercase tracking-[0.14em] text-green-900">
                    {metric}
                  </p>
                ))}
              </div>
              <div className="mt-8 grid gap-3">
                {study.workflow.map((step, index) => (
                  <div key={step} className="grid gap-3 border-t border-zinc-100 py-4 text-sm font-medium md:grid-cols-12">
                    <span className="text-zinc-300 md:col-span-2">0{index + 1}</span>
                    <span className="leading-relaxed text-zinc-600 md:col-span-10">{step}</span>
                  </div>
                ))}
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Conceptual workflow comparison */}
      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Illustrative comparison</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">A possible workflow with structured evidence.</h2>
        <div className="mt-8 grid gap-4">
          {beforeAfter.map(([area, before, after]) => (
            <div key={area} className="grid gap-4 border-t border-zinc-100 pt-5 md:grid-cols-12 md:items-start">
              <p className="text-sm font-bold text-zinc-950 md:col-span-2">{area}</p>
              <p className="text-sm font-medium leading-relaxed text-zinc-500 md:col-span-5"><span className="mr-2 text-[11px] font-black uppercase tracking-wider text-zinc-300">Before</span>{before}</p>
              <p className="text-sm font-medium leading-relaxed text-green-900 md:col-span-5"><span className="mr-2 text-[11px] font-black uppercase tracking-wider text-green-600">After</span>{after}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Implementation timeline */}
      <section className="mt-8 rounded-sm bg-green-950 p-7 text-white">
        <p className="text-sm text-green-100/60">Example pilot sequence</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">A proposed path to evaluate the workflow.</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-3 xl:grid-cols-5">
          {deploymentTimeline.map(([title, body], i) => (
            <li key={title} className="rounded-sm bg-white/10 p-5">
              <span className="text-xs font-black uppercase tracking-[0.18em] text-green-100/50">Step {i + 1}</span>
              <p className="mt-3 text-lg font-medium tracking-tighter">{title}</p>
              <p className="mt-2 text-sm font-medium leading-relaxed text-green-50/70">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Final CTA */}
      <section className="mt-8 rounded-sm bg-white p-7">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-sm text-zinc-400">Explore the prototype</p>
            <h2 className="mt-3 max-w-2xl text-4xl font-medium leading-none tracking-tighter text-zinc-950">
              Turn your next buyer request into a repeatable evidence corridor.
            </h2>
          </div>
          <Link href="/signup" className="inline-flex items-center gap-2 rounded-full bg-green-900 px-6 py-4 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-1 hover:bg-green-800">
            Walk through a corridor <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
