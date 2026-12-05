import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PublicCard, PublicShell } from "@/components/saas/PublicPages";

export const metadata: Metadata = {
  alternates: { canonical: "/about" },
  title: "About the Terravyr Prototype",
  description: "Project overview and product hypothesis for the Terravyr portfolio prototype.",
};

const platformEvolution = [
  ["Capture", "Make supplier, plot, and document evidence a structured, workspace-owned operating record."],
  ["Intelligence", "Add AI extraction, confidence scoring, semantic search, and reviewer workflows on top of that record."],
  ["Interoperability", "Sync readiness into ERP, procurement, ESG, and auditor systems through scoped tokens and signed events."],
  ["Trade infrastructure", "Become the evidence layer corridors depend on across regions, commodities, and buyers."],
];

export default function AboutPage() {
  const operatingBeliefs = [
    ["Evidence has a lifecycle", "Supplier proof moves from request to upload, AI extraction, reviewer action, export, and renewal. Terravyr keeps every stage connected."],
    ["AI needs governance", "The platform treats AI as operational assistance, not final authority. Prompt versions, confidence, and missing evidence remain visible."],
    ["Trade needs interoperability", "Evidence must flow to buyers, auditors, ERP systems, ESG reports, and procurement teams without losing provenance."],
  ];

  const companyPrinciples = [
    "Make compliance work legible for exporters before it becomes a buyer escalation.",
    "Protect customer margins through clear pricing, enforced limits, and visible usage.",
    "Design climate infrastructure that feels premium without becoming obscure to operators.",
    "Keep every output traceable enough for procurement, sustainability, and audit teams.",
  ];

  return (
    <PublicShell
      eyebrow="About the project"
      title="A prototype exploring supplier evidence operations."
      copy="Terravyr is a portfolio project, not an operating company or production compliance service. Its core hypothesis is that sourcing teams need a clearer way to collect, review, and share supplier evidence."
      hideDepth
    >
      <div className="grid gap-5 md:grid-cols-3">
        <PublicCard title="Evidence first" body="We treat every supplier, plot, document, extraction, export, and webhook as part of one defensible operating record." />
        <PublicCard title="Operator-grade AI" body="AI accelerates review, but confidence, provenance, prompt versioning, and human judgment remain visible." />
        <PublicCard title="Built for corridors" body="Terravyr is designed for real commodity flows: exporters, processors, buyers, auditors, and enterprise systems." />
      </div>
      <section className="mt-8 grid gap-6 lg:grid-cols-12">
        <div className="rounded-sm bg-green-950 p-7 text-white lg:col-span-5">
          <p className="text-sm text-green-100/60">Operating thesis</p>
          <h2 className="mt-8 text-5xl font-medium leading-none tracking-tighter">
            Climate claims are only as strong as the evidence system underneath them.
          </h2>
          <p className="mt-6 text-sm font-medium leading-relaxed text-green-50/70">
            Terravyr is built for teams that need buyer confidence, regulatory readiness,
            and repeatable supplier operations before a shipment or audit deadline arrives.
          </p>
        </div>
        <div className="grid gap-4 lg:col-span-7">
          {operatingBeliefs.map(([title, body]) => (
            <article key={title} className="rounded-sm bg-white p-6">
              <h3 className="text-3xl font-medium leading-none tracking-tighter">{title}</h3>
              <p className="mt-4 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-sm text-zinc-400">Principles</p>
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          {companyPrinciples.map((principle, index) => (
            <p key={principle} className="border-t border-zinc-100 py-4 text-sm font-medium leading-relaxed text-zinc-600">
              <span className="mr-6 text-zinc-300">0{index + 1}</span>
              {principle}
            </p>
          ))}
        </div>
      </section>

      {/* Mission & vision */}
      <section className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-sm bg-white p-8">
          <p className="text-sm text-zinc-400">Mission</p>
          <h2 className="mt-6 text-4xl font-medium leading-tight tracking-tighter text-zinc-950">Make supplier evidence defensible by default.</h2>
          <p className="mt-5 text-sm font-medium leading-relaxed text-zinc-500">
            Give every team carrying climate and compliance proof one operating record where evidence is captured,
            reviewed, and exported without losing provenance.
          </p>
        </div>
        <div className="rounded-sm bg-green-950 p-8 text-white">
          <p className="text-sm text-green-100/60">Vision</p>
          <h2 className="mt-6 text-4xl font-medium leading-tight tracking-tighter">The evidence layer beneath regenerative trade.</h2>
          <p className="mt-5 text-sm font-medium leading-relaxed text-green-50/70">
            A future where buyers, auditors, and operators read from the same evidence truth, and compliance is a
            continuous operating rhythm rather than a deadline scramble.
          </p>
        </div>
      </section>

      {/* Platform evolution */}
      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Platform evolution</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">From evidence capture to trade infrastructure.</h2>
        <ol className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {platformEvolution.map(([title, body], i) => (
            <li key={title} className="rounded-sm bg-zinc-50 p-5">
              <span className="text-3xl font-medium leading-none tracking-tighter text-green-900">{String(i + 1).padStart(2, "0")}</span>
              <p className="mt-4 text-lg font-medium tracking-tighter text-zinc-950">{title}</p>
              <p className="mt-2 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Future direction CTA */}
      <section className="mt-8 rounded-sm bg-green-950 p-7 text-white">
        <p className="text-sm text-green-100/60">Where we go next</p>
        <h2 className="mt-6 max-w-3xl text-5xl font-medium leading-none tracking-tighter">
          Build the operating system for evidence-grade trade.
        </h2>
        <p className="mt-6 max-w-2xl text-sm font-medium leading-relaxed text-green-50/70">
          If you are carrying supplier truth through procurement, sustainability, or compliance, we would like to
          understand the corridor you need to move first.
        </p>
        <div className="mt-8 flex flex-wrap gap-4">
          <Link href="/signup" className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-xs font-black uppercase tracking-wider text-green-950">
            Book a walkthrough <ArrowUpRight className="size-4" />
          </Link>
          <Link href="/careers" className="inline-flex items-center gap-2 rounded-full border border-green-700 px-6 py-3 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-1 hover:border-green-500">
            Join the team <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
