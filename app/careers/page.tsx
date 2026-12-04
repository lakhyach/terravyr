import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PublicShell } from "@/components/saas/PublicPages";

export const metadata: Metadata = {
  alternates: { canonical: "/careers" },
  title: "Terravyr Project | Product Feedback",
  description: "Terravyr is a portfolio-stage prototype. Share product feedback or discuss a design-partner pilot.",
};

export default function CareersPage() {
  return (
    <PublicShell
      eyebrow="Project status"
      title="Terravyr is a portfolio-stage product prototype."
      copy="There are no open roles or established operating team represented here. The next step is validating the workflow with operators and potential design partners."
      hideDepth
    >
      <section className="rounded-sm bg-green-950 p-7 text-white">
        <p className="text-sm text-green-100/60">Product validation</p>
        <h2 className="mt-6 max-w-4xl text-5xl font-medium leading-none tracking-tighter">
          Help test whether this workflow solves a real operator problem.
        </h2>
        <p className="mt-6 max-w-2xl text-sm font-medium leading-relaxed text-green-50/70">
          This prototype explores supplier records, evidence review, and exports. It has not yet been validated with paying customers and should not be used for live regulatory submissions.
        </p>
      </section>
      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-sm text-zinc-400">Share feedback</p>
        <p className="mt-6 text-sm font-medium leading-relaxed text-zinc-600">
          Feedback collection is not enabled on this portfolio site. Do not submit personal or supplier information through the demo.
        </p>
        <Link href="/about" className="mt-6 inline-flex items-center gap-2 rounded-full border border-zinc-200 px-6 py-3 text-xs font-black uppercase tracking-wider text-green-900 transition-all hover:-translate-y-1 hover:border-green-900">
          About the project <ArrowUpRight className="size-4" />
        </Link>
      </section>
    </PublicShell>
  );
}
