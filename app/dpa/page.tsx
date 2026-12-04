import type { Metadata } from "next";
import { PublicShell } from "@/components/saas/PublicPages";

export const metadata: Metadata = {
  alternates: { canonical: "/dpa" },
  title: "Data Processing Addendum | Draft",
  description: "Draft data-protection information for the Terravyr portfolio prototype. Not a signed DPA.",
};

export default function DpaPage() {
  return (
    <PublicShell eyebrow="Draft only" title="No production DPA is currently offered." copy="Terravyr is a portfolio-stage prototype and is not accepting customer data for live processing.">
      <section className="rounded-sm bg-white p-7">
        <h2 className="text-2xl font-semibold tracking-tight text-zinc-950">Before any real customer use</h2>
        <p className="mt-4 text-sm font-medium leading-relaxed text-zinc-600">
          This page is informational and is not a Data Processing Addendum, contract, or legal commitment. The subprocessors, regions, retention periods, deletion procedures, and security controls required for a production service have not been finalized or independently verified. Do not upload personal, supplier, or commercially sensitive data to the demo.
        </p>
        <p className="mt-4 text-sm font-medium leading-relaxed text-zinc-600">
          Any future pilot involving real data must first have an agreed data-processing contract, verified provider configuration, retention and deletion procedures, and an appropriate security review.
        </p>
      </section>
    </PublicShell>
  );
}
