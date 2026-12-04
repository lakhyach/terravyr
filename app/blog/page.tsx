import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PublicShell } from "@/components/saas/PublicPages";
import { articles } from "@/lib/public-content";

export const metadata: Metadata = {
  alternates: { canonical: "/blog" },
  title: "Terravyr Product Notes | EUDR and Supplier Evidence",
  description: "Terravyr product notes on EUDR evidence workflows, Scope 3 supplier data, and AI-assisted review.",
};

export default function BlogPage() {
  return (
    <PublicShell
      eyebrow="Blog"
      title="Field notes for climate evidence operators."
      copy="Product notes and workflow hypotheses. Verify regulatory information with current primary sources; these articles are not legal or compliance advice."
      hideDepth
    >
      <div className="grid gap-6">
        {articles.map((article) => (
          <article id={article.slug} key={article.slug} className="grid gap-8 rounded-sm bg-white p-7 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">{article.category} · {article.date}</p>
              <h2 className="mt-6 text-5xl font-medium leading-[0.95] tracking-tighter">{article.title}</h2>
            </div>
            <div className="lg:col-span-8">
              <p className="text-xl font-medium leading-tight tracking-tighter text-green-900">{article.summary}</p>
              <p className="mt-8 text-sm font-medium leading-relaxed text-zinc-500">{article.body}</p>
              <div className="mt-8 grid gap-3">
                {article.sections.map((section, index) => (
                  <div key={section} className="grid gap-3 border-t border-zinc-100 py-4 text-sm font-medium md:grid-cols-12">
                    <span className="text-zinc-300 md:col-span-2">0{index + 1}</span>
                    <span className="leading-relaxed text-zinc-600 md:col-span-10">{section}</span>
                  </div>
                ))}
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Editorial themes */}
      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Editorial themes</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">What we write about.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            ["EUDR readiness", "Operating models for plot evidence, legality, and due-diligence statements."],
            ["Scope 3 evidence", "Moving from averages to supplier-specific, defensible emissions data."],
            ["AI & compliance", "Grounded extraction, confidence, and reviewer governance — not hype."],
            ["Industry trends", "How buyers, regulators, and auditors are reshaping evidence expectations."],
          ].map(([title, body]) => (
            <article key={title} className="rounded-sm bg-zinc-50 p-5">
              <h3 className="text-xl font-medium leading-none tracking-tighter text-zinc-950">{title}</h3>
              <p className="mt-3 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Subscribe CTA */}
      <section className="mt-8 rounded-sm bg-green-950 p-7 text-white">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-sm text-green-100/60">Stay close to the evidence frontier</p>
            <h2 className="mt-3 max-w-2xl text-4xl font-medium leading-none tracking-tighter">
              New writing on compliance, AI, and evidence operations.
            </h2>
          </div>
          <Link href="/contact" className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-4 text-xs font-black uppercase tracking-wider text-green-950">
            Get notified <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
