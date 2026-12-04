import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PublicShell } from "@/components/saas/PublicPages";

export const metadata: Metadata = {
  alternates: { canonical: "/contact" },
  title: "Terravyr Product Feedback",
  description: "Share feedback about the Terravyr portfolio prototype and its supplier evidence workflow hypothesis.",
};

export default function ContactPage() {
  return (
    <PublicShell eyebrow="Contact" title="Help shape the product hypothesis." copy="Terravyr is a portfolio-stage prototype. There is no sales, support, or customer-success team, and we are not accepting live customer data or pilot onboarding." hideDepth>
      <section className="rounded-sm bg-white p-7">
        <h2 className="text-2xl font-semibold tracking-tight text-zinc-950">Product feedback</h2>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-zinc-600">
          Feedback collection is not enabled on this site. Do not send personal data, supplier lists, geolocation, documents, or confidential business details through the portfolio demo.
        </p>
        <Link href="/demo" className="mt-6 inline-flex items-center gap-2 rounded-full bg-green-900 px-6 py-4 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-1">
          Explore prototype screens <ArrowUpRight className="size-4" />
        </Link>
      </section>
    </PublicShell>
  );
}
