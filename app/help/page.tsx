import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PublicShell } from "@/components/saas/PublicPages";

export const metadata: Metadata = {
  alternates: { canonical: "/help" },
  title: "Terravyr Prototype Information",
  description: "Prototype scope, documentation, and safe evaluation guidance for Terravyr.",
};

export default function HelpPage() {
  return (
    <PublicShell eyebrow="Prototype information" title="Terravyr does not provide production support." copy="This site showcases a product prototype. Support queues, service levels, incident response, and customer onboarding have not been established." hideDepth>
      <section className="rounded-sm bg-white p-7">
        <h2 className="text-2xl font-semibold tracking-tight text-zinc-950">Evaluate safely</h2>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-zinc-600">
          Use synthetic or redacted information only. The prototype is not for production workflows, legal or regulatory decisions, or sensitive data. The documentation describes code and product concepts, not a service availability commitment.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/signup" className="inline-flex items-center gap-2 rounded-full bg-green-900 px-6 py-4 text-xs font-black uppercase tracking-wider text-white">Product walkthrough <ArrowUpRight className="size-4" /></Link>
          <Link href="/docs" className="inline-flex items-center gap-2 rounded-full border border-zinc-200 px-6 py-4 text-xs font-black uppercase tracking-wider text-green-900">Prototype documentation <ArrowUpRight className="size-4" /></Link>
          <Link href="/status" className="inline-flex items-center gap-2 rounded-full border border-zinc-200 px-6 py-4 text-xs font-black uppercase tracking-wider text-green-900">Deployment status <ArrowUpRight className="size-4" /></Link>
        </div>
      </section>
    </PublicShell>
  );
}
