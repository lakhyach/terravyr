import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PublicShell } from "@/components/saas/PublicPages";
import { articles } from "@/lib/public-content";

export async function generateStaticParams() {
  return articles.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = articles.find((a) => a.slug === slug);
  if (!article) return { title: "Not Found" };
  return {
    title: `${article.title} | Terravyr Blog`,
    description: article.summary,
    alternates: { canonical: `/blog/${article.slug}` },
    openGraph: {
      title: article.title,
      description: article.summary,
      type: "article",
      publishedTime: article.date,
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = articles.find((a) => a.slug === slug);
  if (!article) notFound();

  return (
    <PublicShell
      eyebrow={`${article.category} · ${article.date}`}
      title={article.title}
      copy={article.summary}
    >
      <div className="grid gap-8">
        <article className="rounded-sm bg-white p-8">
          <p className="text-base font-medium leading-relaxed text-zinc-600">{article.body}</p>
          <div className="mt-10 grid gap-4 border-t border-zinc-100 pt-8">
            {article.sections.map((section, index) => (
              <div key={section} className="grid gap-4 border-t border-zinc-100 py-5 text-sm font-medium md:grid-cols-12">
                <span className="text-zinc-300 md:col-span-2">0{index + 1}</span>
                <p className="leading-relaxed text-zinc-700 md:col-span-10">{section}</p>
              </div>
            ))}
          </div>
        </article>

        <div className="rounded-sm bg-green-950 p-8 text-white">
          <p className="text-xs font-black uppercase tracking-[0.18em] text-green-400">Ready to get started?</p>
          <h2 className="mt-4 text-3xl font-medium leading-none tracking-tighter">
            Build your compliance operating layer.
          </h2>
          <div className="mt-6 flex flex-wrap gap-4">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-xs font-black uppercase tracking-wider text-green-950 transition-all hover:-translate-y-0.5"
            >
              Start free <ArrowUpRight className="size-4" />
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-full border border-green-700 px-5 py-3 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-0.5"
            >
              Book a demo
            </Link>
          </div>
        </div>

        <div className="text-center">
          <Link href="/blog" className="text-sm font-medium text-zinc-500 hover:text-zinc-950">
            ← All articles
          </Link>
        </div>
      </div>
    </PublicShell>
  );
}
