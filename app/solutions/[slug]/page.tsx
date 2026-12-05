import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowUpRight, CheckCircle } from "lucide-react";
import { PublicShell } from "@/components/saas/PublicPages";
import { solutions } from "@/lib/solution-content";
import { jsonLdMarkup, solutionJsonLd } from "@/lib/seo";

export async function generateStaticParams() {
  return solutions.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const solution = solutions.find((s) => s.slug === slug);
  if (!solution) return { title: "Not Found" };
  return {
    title: solution.metaTitle,
    description: solution.description,
    alternates: { canonical: `/solutions/${solution.slug}` },
    openGraph: { title: solution.metaTitle, description: solution.description },
  };
}

export default async function SolutionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const solution = solutions.find((s) => s.slug === slug);
  if (!solution) notFound();
  const solutionStructuredData = solutionJsonLd(solution.slug);

  return (
    <PublicShell
      eyebrow={solution.eyebrow}
      title={solution.title}
      copy={solution.description}
    >
      {solutionStructuredData && (
        <script
          id={`terravyr-solution-${solution.slug}-jsonld`}
          type="application/ld+json"
          dangerouslySetInnerHTML={jsonLdMarkup(solutionStructuredData)}
        />
      )}
      <div className="grid gap-8">
        <div className="grid gap-6 rounded-sm bg-white p-8 lg:grid-cols-2">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">The problem</p>
            <p className="mt-4 text-xl font-medium leading-tight tracking-tighter text-zinc-950">{solution.problem}</p>
          </div>
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">The outcome</p>
            <p className="mt-4 text-xl font-medium leading-tight tracking-tighter text-green-900">{solution.outcome}</p>
          </div>
        </div>

        <div className="rounded-sm bg-white p-8">
          <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Built for</p>
          <p className="mt-4 text-sm font-medium leading-relaxed text-zinc-600">{solution.buyer}</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-sm bg-white p-8">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Capabilities</p>
            <ul className="mt-6 grid gap-4">
              {solution.capabilities.map((cap) => (
                <li key={cap} className="flex items-start gap-3">
                  <CheckCircle className="mt-0.5 size-4 shrink-0 text-green-700" />
                  <span className="text-sm font-medium leading-relaxed text-zinc-700">{cap}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-sm bg-white p-8">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Workflow</p>
            <ol className="mt-6 grid gap-4">
              {solution.workflow.map((step, index) => (
                <li key={step} className="flex items-start gap-4">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-green-950 text-xs font-bold text-white">
                    {index + 1}
                  </span>
                  <span className="text-sm font-medium leading-relaxed text-zinc-700">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {solution.faqs.length > 0 && (
          <div className="rounded-sm bg-white p-8">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Frequently asked</p>
            <div className="mt-6 grid gap-6">
              {solution.faqs.map(({ question, answer }) => (
                <div key={question} className="border-t border-zinc-100 pt-6">
                  <p className="font-semibold text-zinc-950">{question}</p>
                  <p className="mt-3 text-sm font-medium leading-relaxed text-zinc-600">{answer}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-sm bg-green-950 p-8 text-white">
          <p className="text-xs font-black uppercase tracking-[0.18em] text-green-400">Get started</p>
          <h2 className="mt-4 text-3xl font-medium leading-none tracking-tighter">{solution.primaryKeyword}</h2>
          <div className="mt-6 flex flex-wrap gap-4">
            <Link
              href={`/signup?intent=${solution.slug}`}
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-xs font-black uppercase tracking-wider text-green-950 transition-all hover:-translate-y-0.5"
            >
              Start workspace <ArrowUpRight className="size-4" />
            </Link>
            <Link
              href={`/contact?intent=${solution.slug}`}
              className="inline-flex items-center gap-2 rounded-full border border-green-700 px-5 py-3 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-0.5"
            >
              Talk to our team
            </Link>
          </div>
        </div>

        <div className="text-center">
          <Link
            href="/solutions"
            className="text-sm font-medium text-zinc-500 hover:text-zinc-950"
          >
            ← All solutions
          </Link>
        </div>
      </div>
    </PublicShell>
  );
}
