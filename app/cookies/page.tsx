import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/saas/PublicPages";

export const metadata: Metadata = {
  alternates: { canonical: "/cookies" },
  title: "Cookie Policy",
  description:
    "Cookie behavior for the read-only Terravyr portfolio prototype.",
};

export default function CookiePolicyPage() {
  return (
    <PublicShell
      eyebrow="Cookies"
      title="Cookie Policy"
      copy="This page describes the current read-only portfolio preview. It is not a notice for a production service."
    >
      <div className="mt-8 grid gap-6 rounded-sm bg-white p-7 text-sm font-medium leading-relaxed text-zinc-600">
        <p>
          The public walkthrough is read-only. Terravyr does not set authentication or analytics cookies for visitors to
          this prototype preview, and optional analytics are disabled on the portfolio deployment.
        </p>
        <p>
          Authenticated product workflows and customer data collection are not available. Do not enter sensitive or
          operational information. A future production service would need its own reviewed privacy and cookie notices
          before those workflows could be enabled.
        </p>
        <p>
          See the <Link className="underline" href="/privacy">Privacy page</Link> for the prototype’s current data-use
          scope.
        </p>
      </div>
    </PublicShell>
  );
}
