import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PublicShell } from "@/components/saas/PublicPages";
import { solutions } from "@/lib/solution-content";

export const metadata: Metadata = {
  title: "Solutions",
  description:
    "Explore Terravyr workflows for EUDR compliance, supplier traceability, Scope 3 supplier data, regenerative evidence MRV, and AI evidence extraction.",
  alternates: {
    canonical: "/solutions",
  },
};

export default function SolutionsPage() {
  return (
    <PublicShell
      eyebrow="Solutions"
      title="Evidence systems for climate-critical supply chains"
      copy="Terravyr maps the operational realities behind compliant trade: supplier onboarding, geolocation evidence, AI extraction, audit trails, buyer exports, and enterprise integrations."
      hideDepth
    >
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {solutions.map((solution) => (
          <Link
            key={solution.slug}
            href={`/solutions/${solution.slug}`}
            className="group flex min-h-[340px] flex-col justify-between rounded-sm border border-zinc-100 bg-white/90 p-7 transition-all hover:-translate-y-1 hover:bg-white"
          >
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">
                // {solution.eyebrow}
              </p>
              <h2 className="mt-10 text-3xl font-medium leading-none tracking-tighter text-zinc-950">
                {solution.title}
              </h2>
              <p className="mt-5 text-sm font-medium leading-relaxed text-zinc-500">
                {solution.description}
              </p>
            </div>
            <span className="mt-10 center-item justify-start gap-2 text-sm font-black uppercase tracking-wider text-green-900">
              Explore workflow <ArrowUpRight className="size-4 transition group-hover:translate-x-1 group-hover:-translate-y-1" />
            </span>
          </Link>
        ))}
      </div>

      {/* Industry problems */}
      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Industry problems</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">The operating gaps compliant trade keeps hitting.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[
            ["Fragmented supplier data", "Records live across email, drives, and spreadsheets, with no single owner or provenance."],
            ["Deadline pressure", "Proof is assembled reactively under buyer or audit deadlines instead of continuously."],
            ["Unverifiable claims", "Sustainability and legality claims lack the structured evidence to survive scrutiny."],
            ["Manual review", "Document checks are slow, inconsistent, and leave no record of who decided what."],
            ["Scattered exports", "Buyer responses are rebuilt by hand for every request, in every format."],
            ["Disconnected systems", "Evidence never reaches the ERP, ESG, and procurement systems that need it."],
          ].map(([title, body]) => (
            <article key={title} className="rounded-sm bg-zinc-50 p-5">
              <h3 className="text-2xl font-medium leading-none tracking-tighter text-zinc-950">{title}</h3>
              <p className="mt-4 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Platform modules */}
      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Platform modules</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">The modules every solution is built from.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            ["Suppliers", "A workspace-owned identity model for every origin, dealer, and processor."],
            ["Plots & geolocation", "Boundaries and coordinates linked to the suppliers and shipments they serve."],
            ["Evidence", "Documents, AI extractions, confidence, versions, and reviewer decisions in one record."],
            ["Risk & forecast", "Deforestation and readiness signals that surface gaps before deadlines."],
            ["Audit packs", "Controlled, signed exports buyers and auditors can rely on."],
            ["Reports", "Buyer-ready and executive summaries generated from live workspace data."],
            ["Copilot", "Grounded answers and next steps drawn from real workspace evidence."],
            ["API & webhooks", "Scoped tokens and signed events to sync readiness into enterprise systems."],
          ].map(([title, body]) => (
            <article key={title} className="rounded-sm bg-zinc-50 p-5">
              <h3 className="text-xl font-medium leading-none tracking-tighter text-zinc-950">{title}</h3>
              <p className="mt-3 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Business outcomes */}
      <section className="mt-8 rounded-sm bg-green-950 p-7 text-white">
        <p className="text-sm text-green-100/60">Business outcomes</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">What teams get from a solution lane.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            ["Faster buyer response", "Answer evidence requests with a controlled pack instead of a folder hunt."],
            ["Earlier risk visibility", "See missing geolocation, legality, and document evidence before pressure arrives."],
            ["Repeatable operations", "Turn one corridor into a weekly rhythm that scales across regions."],
          ].map(([title, body]) => (
            <article key={title} className="rounded-sm bg-white/10 p-5">
              <p className="text-lg font-medium tracking-tighter">{title}</p>
              <p className="mt-2 text-sm font-medium leading-relaxed text-green-50/70">{body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="mt-8 rounded-sm bg-white p-7">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-sm text-zinc-400">Find your solution</p>
            <h2 className="mt-3 max-w-2xl text-4xl font-medium leading-none tracking-tighter text-zinc-950">
              Start with the workflow already creating operational risk.
            </h2>
          </div>
          <Link href="/signup" className="inline-flex items-center gap-2 rounded-full bg-green-900 px-6 py-4 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-1 hover:bg-green-800">
            Match a solution to your corridor <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
