import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/saas/PublicPages";

export const metadata: Metadata = {
  alternates: { canonical: "/cookies" },
  title: "Cookie Policy",
  description:
    "The cookies Terravyr uses, why we use them, how long they last, and how to manage or withdraw your consent.",
};

const LAST_UPDATED = "June 2026";

const cookies: Array<{ name: string; type: string; purpose: string; retention: string }> = [
  {
    name: "terravyr_session",
    type: "Strictly necessary",
    purpose: "Keeps you signed in and authenticates requests. The Service cannot function without it.",
    retention: "Up to 30 days",
  },
  {
    name: "terravyr_mfa_pending",
    type: "Strictly necessary",
    purpose: "Holds a short-lived multi-factor authentication challenge during sign-in.",
    retention: "5 minutes",
  },
  {
    name: "terravyr_visitor",
    type: "Analytics",
    purpose: "A first-party identifier used to measure page views and understand product usage. Not used for advertising.",
    retention: "Up to 12 months",
  },
];

export default function CookiePolicyPage() {
  return (
    <PublicShell
      eyebrow="Cookies"
      title="Cookie Policy"
      copy="The cookies Terravyr uses, why we use them, and how you can manage your choices."
    >
      <p className="text-sm font-medium text-zinc-400">Last updated: {LAST_UPDATED}</p>

      <div className="mt-8 grid gap-8">
        <section>
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-950">What cookies are</h2>
          <p className="mt-3 text-sm font-medium leading-relaxed text-zinc-600">
            Cookies are small text files stored on your device. Terravyr uses only first-party cookies — set by Terravyr
            itself — and does not use third-party advertising or cross-site tracking cookies.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-950">Categories we use</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm font-medium leading-relaxed text-zinc-600">
            <li><strong>Strictly necessary:</strong> required for sign-in, security, and core functionality. These are always active and cannot be switched off.</li>
            <li><strong>Analytics:</strong> help us measure page views and improve the product. These are only set when you accept analytics cookies.</li>
            <li><strong>Functional and marketing:</strong> not currently used by Terravyr.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-950">Cookies in use</h2>
          <div className="mt-4 overflow-x-auto rounded-sm border border-zinc-100 bg-white">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50">
                  <th className="px-5 py-3 text-left text-[10px] font-black uppercase tracking-[0.16em] text-zinc-400">Cookie</th>
                  <th className="px-5 py-3 text-left text-[10px] font-black uppercase tracking-[0.16em] text-zinc-400">Type</th>
                  <th className="px-5 py-3 text-left text-[10px] font-black uppercase tracking-[0.16em] text-zinc-400">Purpose</th>
                  <th className="px-5 py-3 text-left text-[10px] font-black uppercase tracking-[0.16em] text-zinc-400">Retention</th>
                </tr>
              </thead>
              <tbody>
                {cookies.map((c) => (
                  <tr key={c.name} className="border-b border-zinc-100 last:border-0">
                    <td className="px-5 py-4 font-medium text-zinc-900">{c.name}</td>
                    <td className="px-5 py-4 text-zinc-500">{c.type}</td>
                    <td className="px-5 py-4 text-zinc-600">{c.purpose}</td>
                    <td className="px-5 py-4 text-zinc-500">{c.retention}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-950">Managing your choices</h2>
          <p className="mt-3 text-sm font-medium leading-relaxed text-zinc-600">
            When you first visit, you can accept all cookies or reject non-essential cookies. You can change your choice
            at any time using the &quot;Cookie preferences&quot; link in the footer, or by clearing cookies in your
            browser settings. Withdrawing consent stops analytics cookies from being set; strictly necessary cookies
            remain because the Service depends on them.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-950">Related policies</h2>
          <p className="mt-3 text-sm font-medium leading-relaxed text-zinc-600">
            See our <Link className="underline" href="/privacy">Privacy Policy</Link> for how we handle personal data and
            the <Link className="underline" href="/dpa">Data Processing Addendum</Link> for subprocessors and regions.
          </p>
        </section>
      </div>
    </PublicShell>
  );
}
