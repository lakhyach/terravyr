import Link from "next/link";
import Image from "next/image";
import { DemoSandbox } from "@/components/saas/DemoSandbox";
import { ArrowUpRight } from "lucide-react";
import { PublicShell } from "@/components/saas/PublicPages";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  path: "/demo",
  title: "Terravyr — Supplier Evidence Workflow Prototype",
  description:
    "Explore illustrative supplier evidence screens for a portfolio prototype. The sample records are synthetic; no live compliance service or customer-data pilot is available.",
  images: ["/showcase/portfolio-cover.png"],
});

const walkthrough = [
  ["Supplier workspace", "Organize supplier records and review profile fields in a single product surface."],
  ["Plot and evidence records", "Explore how plot details, uploaded files, and evidence statuses are represented."],
  ["AI-assisted review", "Review extraction results as suggestions that require human verification."],
  ["Exports", "Inspect prototype report and export flows; outputs are drafts, not official regulatory filings."],
];

export default function DemoPage() {
  return (
    <PublicShell
      eyebrow="Product walkthrough"
      title="Explore an illustrative supplier evidence workflow."
      copy="Terravyr is a portfolio-stage prototype. The screens and seeded records demonstrate product concepts, not a live customer deployment. Use only synthetic or redacted data."
      hideDepth
    >
      <div className="grid gap-5 md:grid-cols-2">
        {walkthrough.map(([title, body], index) => (
          <article key={title} className="rounded-sm bg-white p-7">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Step 0{index + 1}</p>
            <h2 className="mt-8 text-3xl font-medium leading-none tracking-tighter text-zinc-950">{title}</h2>
            <p className="mt-4 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
          </article>
        ))}
      </div>
      <DemoSandbox />
      <section className="mt-8 grid gap-6">
        {[
          ["Workspace overview", "/showcase/dashboard.svg"],
          ["Evidence review", "/showcase/evidence-workflow.svg"],
          ["Draft report export", "/showcase/export-reports.svg"],
        ].map(([title, src]) => (
          <figure key={src} className="overflow-hidden rounded-sm bg-white p-4 md:p-6">
            <figcaption className="mb-4 text-sm font-semibold text-zinc-800">{title} · illustrative prototype screen</figcaption>
            <Image src={src} alt={`${title}, an illustrative Terravyr prototype screen`} width={1280} height={800} loading="eager" unoptimized className="h-auto w-full rounded-sm" />
          </figure>
        ))}
      </section>
      <section className="mt-8 rounded-sm bg-green-950 p-7 text-white">
        <p className="text-sm text-green-100/60">Safe evaluation</p>
        <h2 className="mt-4 text-3xl font-medium tracking-tighter">No live-data pilot is available yet.</h2>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-green-50/70">
          Production deployment, security review, provider validation, and customer data terms remain incomplete. Do not use these workflows for operational decisions, regulatory submissions, or sensitive records.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/case-studies" className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-xs font-black uppercase tracking-wider text-green-950">See workflow scenarios <ArrowUpRight className="size-4" /></Link>
          <Link href="/docs" className="inline-flex items-center gap-2 rounded-full border border-white/20 px-5 py-3 text-xs font-black uppercase tracking-wider text-white">Read product docs <ArrowUpRight className="size-4" /></Link>
        </div>
      </section>
    </PublicShell>
  );
}
