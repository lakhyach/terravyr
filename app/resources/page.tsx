import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PublicShell } from "@/components/saas/PublicPages";
import { resourceLibrary } from "@/lib/public-content";

export const metadata: Metadata = {
  alternates: { canonical: "/resources" },
  title: "Terravyr Resources | EUDR, Scope 3, AI evidence guides",
  description: "Guides and operating checklists for EUDR evidence, Scope 3 supplier data, AI extraction, and webhook verification.",
};

const learningPaths = [
  ["EUDR evidence", "Concepts for organizing plot boundaries, legality records, and due-diligence review."],
  ["Scope 3 evidence", "Move from annual averages toward supplier-specific, audit-ready emissions evidence."],
  ["AI for compliance", "Use extraction, confidence, and reviewer workflows without ungrounded claims."],
  ["Enterprise integration", "Wire scoped tokens and signed webhooks into ERP, procurement, and ESG systems."],
];

const recommendedReading = [
  ["/blog", "Blog — field notes for evidence operators"],
  ["/case-studies", "Illustrative workflow scenarios"],
  ["/docs", "Docs — implementation and API guidance"],
  ["/trust", "Trust center — security and procurement materials"],
];

export default function ResourcesPage() {
  return (
    <PublicShell
      eyebrow="Resources"
      title="Operating guides for climate evidence teams."
      copy="Prototype guides and checklists for evaluating supplier evidence workflows. They do not replace legal advice or current regulator guidance."
      hideDepth
    >
      <div className="grid gap-5 md:grid-cols-2">
        {resourceLibrary.map(([title, body, checkpoints]) => (
          <article key={title} className="rounded-sm bg-white p-7">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Guide</p>
            <h2 className="mt-10 text-4xl font-medium leading-none tracking-tighter">{title}</h2>
            <p className="mt-5 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
            <div className="mt-8 grid gap-2">
              {(checkpoints || []).map((checkpoint) => (
                <p key={checkpoint} className="border-t border-zinc-100 py-3 text-xs font-black uppercase tracking-[0.16em] text-green-900">
                  {checkpoint}
                </p>
              ))}
            </div>
          </article>
        ))}
      </div>

      {/* Learning paths */}
      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Learning paths</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">Pick the path that matches your deadline.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {learningPaths.map(([title, body], i) => (
            <article key={title} className="rounded-sm bg-zinc-50 p-5">
              <span className="text-3xl font-medium leading-none tracking-tighter text-green-900">{String(i + 1).padStart(2, "0")}</span>
              <p className="mt-4 text-lg font-medium tracking-tighter text-zinc-950">{title}</p>
              <p className="mt-2 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Recommended reading */}
      <section className="mt-8 rounded-sm bg-green-950 p-7 text-white">
        <p className="text-sm text-green-100/60">Recommended reading</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">Where to go deeper.</h2>
        <div className="mt-8 grid gap-3">
          {recommendedReading.map(([href, label]) => (
            <Link key={href} href={href} className="flex items-center justify-between border-t border-white/10 py-4 text-sm font-medium text-green-50/80 transition hover:text-white">
              {label}
              <ArrowUpRight className="size-4" />
            </Link>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}
