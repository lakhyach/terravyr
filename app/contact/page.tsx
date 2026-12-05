import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { LeadCaptureForm } from "@/components/saas/CustomerLifecycleForms";
import { PublicCard, PublicShell } from "@/components/saas/PublicPages";

export const metadata: Metadata = {
  alternates: { canonical: "/contact" },
  title: "Contact Terravyr",
  description: "Contact Terravyr about supplier evidence workflows and workspace access.",
};

export default function ContactPage() {
  return (
    <PublicShell eyebrow="Contact" title="Tell us which evidence corridor needs attention first." copy="Share your company, commodity, region, and workflow needs so the team can route your enquiry." hideDepth>
      <div className="grid gap-6 xl:grid-cols-12">
        <section className="xl:col-span-7"><LeadCaptureForm /></section>
        <aside className="grid content-start gap-5 xl:col-span-5">
          <PublicCard meta="Workspace" title="Ready to get started?" body="Create a workspace to organize supplier, plot, and evidence records." />
          <Link href="/signup" className="inline-flex w-fit items-center gap-2 rounded-full bg-green-900 px-5 py-3 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-1">
            Create a workspace <ArrowUpRight className="size-4" />
          </Link>
        </aside>
      </div>
    </PublicShell>
  );
}
