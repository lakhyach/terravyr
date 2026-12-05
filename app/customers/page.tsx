import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PublicShell } from "@/components/saas/PublicPages";
import { customerSegments } from "@/lib/public-content";

export const metadata: Metadata = {
  alternates: { canonical: "/customers" },
  title: "Who Terravyr Is Designed For",
  description: "Target user groups for the Terravyr portfolio-stage prototype. No customer deployments are represented here.",
};

const outcomes = [
  ["Exporters", "Reduce buyer-request chaos by turning supplier evidence, plot registers, and due-diligence files into one workspace."],
  ["Processors", "Standardize document quality and risk review across origin teams, commodities, and shipment approval cycles."],
  ["Buyers", "Receive evidence packs and webhook updates with enough provenance for procurement, ESG, and assurance review."],
];

const industries = [
  ["Coffee & cocoa", "Smallholder-dense origins where plot boundaries and farmer records are the hardest evidence to assemble."],
  ["Palm oil", "Mill-to-plantation traceability with concession legality and deforestation-risk screening."],
  ["Timber & pulp", "Chain-of-custody from harvest unit to shipment, with legality and species documentation."],
  ["Soy & cattle", "Land-use-change screening and supplier declarations across large, fast-moving sourcing regions."],
  ["Rubber", "Aggregated dealer networks where origin proof and first-mile records are fragmented."],
  ["Multi-commodity buyers", "Importers consolidating evidence from many suppliers, regions, and commodities at once."],
];

const adoption = [
  ["Pilot corridor", "Prove one buyer corridor end-to-end with real suppliers, plots, and evidence."],
  ["Expand suppliers", "Onboard more origins and reviewers as evidence volume grows, with limits enforced server-side."],
  ["Multi-region", "Operate parallel corridors that share the same supplier and plot records."],
  ["Enterprise governance", "Add SSO-ready controls, ERP sync, auditor access, and custom retention."],
];

const successFramework = [
  ["Onboarding", "Guided supplier import, evidence taxonomy, and review-queue configuration."],
  ["Activation", "First readiness review and first controlled audit-pack export."],
  ["Expansion", "More corridors, AI credits, exports, and integrations tied to real volume."],
  ["Renewal", "Quarterly evidence-health reviews keep readiness and risk visible before deadlines."],
];

export default function CustomersPage() {
  return (
    <PublicShell
      eyebrow="Target users"
      title="Designed around supplier evidence work."
      copy="These are the user groups the prototype is intended to serve. They are target segments, not a customer list or proof of adoption."
      hideDepth
    >
      <div className="grid gap-4 md:grid-cols-3">
        {customerSegments.map((segment, index) => (
          <div key={segment} className="rounded-sm bg-white p-7">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">// 0{index + 1}</p>
            <h2 className="mt-12 text-4xl font-medium leading-none tracking-tighter">{segment}</h2>
          </div>
        ))}
      </div>

      <section className="mt-8 grid gap-5 md:grid-cols-3">
        {outcomes.map(([title, body]) => (
          <article key={title} className="rounded-sm bg-green-950 p-7 text-white">
            <p className="text-sm text-green-100/60">Potential workflow</p>
            <h2 className="mt-10 text-4xl font-medium leading-none tracking-tighter">{title}</h2>
            <p className="mt-5 text-sm font-medium leading-relaxed text-green-50/70">{body}</p>
          </article>
        ))}
      </section>

      {/* Industry solutions */}
      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Industry solutions</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">Evidence shaped to each commodity reality.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {industries.map(([title, body]) => (
            <article key={title} className="rounded-sm bg-zinc-50 p-5">
              <h3 className="text-2xl font-medium leading-none tracking-tighter text-zinc-950">{title}</h3>
              <p className="mt-4 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Adoption timeline */}
      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Adoption timeline</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">From one corridor to a global evidence network.</h2>
        <ol className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {adoption.map(([title, body], i) => (
            <li key={title} className="rounded-sm bg-zinc-50 p-5">
              <span className="text-3xl font-medium leading-none tracking-tighter text-green-900">{String(i + 1).padStart(2, "0")}</span>
              <p className="mt-4 text-lg font-medium tracking-tighter text-zinc-950">{title}</p>
              <p className="mt-2 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Customer success framework */}
      <section className="mt-8 rounded-sm bg-green-950 p-7 text-white">
        <p className="text-sm text-green-100/60">Customer success framework</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">A rhythm that keeps evidence current.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {successFramework.map(([title, body]) => (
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
            <p className="text-sm text-zinc-400">Evaluate the prototype</p>
            <h2 className="mt-3 max-w-2xl text-4xl font-medium leading-none tracking-tighter text-zinc-950">
              Start with the corridor your buyers are asking about first.
            </h2>
          </div>
          <Link href="/signup" className="inline-flex items-center gap-2 rounded-full bg-green-900 px-6 py-4 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-1 hover:bg-green-800">
            See a corridor walkthrough <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
