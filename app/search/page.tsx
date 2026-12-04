import Link from "next/link";
import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { PublicShell } from "@/components/saas/PublicPages";
import { searchPublicContent } from "@/lib/public-content";

export const metadata: Metadata = {
  title: "Search Terravyr | Climate evidence resources",
  description: "Search Terravyr public resources across EUDR, Scope 3, AI evidence operations, integrations, and case studies.",
};

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const results = searchPublicContent(q);

  return (
    <PublicShell
      eyebrow="Search"
      title="Find the evidence workflow you need."
      copy="Search public Terravyr resources across compliance guides, case studies, integrations, and operating notes."
    >
      <form action="/search" className="rounded-sm bg-white p-5">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search EUDR, Scope 3, webhooks, AI extraction..."
          className="w-full rounded-sm bg-zinc-50 px-5 py-4 text-sm font-medium outline-none"
        />
      </form>
      <div className="mt-6 grid gap-4">
        {results.map((result) => (
          <Link key={`${result.href}-${result.title}`} href={result.href} className="grid gap-4 rounded-sm bg-white p-6 transition hover:-translate-y-1 md:grid-cols-12">
            <span className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300 md:col-span-2">{result.type}</span>
            <span className="text-3xl font-medium leading-none tracking-tighter md:col-span-4">{result.title}</span>
            <span className="text-sm font-medium leading-relaxed text-zinc-500 md:col-span-5">{result.body}</span>
            <span className="center-item md:col-span-1"><ArrowUpRight className="size-4" /></span>
          </Link>
        ))}
      </div>
    </PublicShell>
  );
}
