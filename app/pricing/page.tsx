import Link from "next/link";
import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { PublicShell } from "@/components/saas/PublicPages";
import { pricingAddOns, pricingPlans } from "@/lib/brand";

export const metadata: Metadata = {
  alternates: { canonical: "/pricing" },
  title: "Terravyr Pricing Hypotheses",
  description: "Illustrative pricing hypotheses for a portfolio-stage prototype; no paid plans are currently offered.",
};

const comparisonRows = [
  ["Seats", "seats"],
  ["Suppliers", "suppliers"],
  ["Plots", "plots"],
  ["Evidence documents", "documents"],
  ["Storage", "storageGb"],
  ["Audit-pack exports", "exports"],
  ["AI credits", "aiCredits"],
  ["API tokens", "apiTokens"],
  ["Webhook endpoints", "webhooks"],
] as const;

const pricingPrinciples = [
  {
    title: "Low-friction entry",
    body:
      "Starter is priced for small exporters and processors that need to prove one buyer corridor before committing to a larger rollout.",
  },
  {
    title: "Usage with guardrails",
    body:
      "AI, storage, exports, webhooks, API tokens, suppliers, plots, and seats are capped server-side so customers do not discover surprise usage later.",
  },
  {
    title: "Upgrade by operating scale",
    body:
      "Growth and Scale unlock the practical reasons teams expand: more origins, more reviewers, more evidence volume, and deeper enterprise integration.",
  },
];

const faq = [
  [
    "Are these prices available for purchase?",
    "No. They are unvalidated discussion hypotheses; no paid service or active subscription offer is available.",
  ],
  [
    "Have plan limits been validated with customers?",
    "No. The shown limits are product concepts and need customer discovery, cost modeling, and operational verification.",
  ],
  [
    "Is checkout enabled?",
    "No. Payment provider credentials and production checkout have not been verified for a customer-facing launch.",
  ],
  [
    "Can I evaluate the workflow?",
    "Use the demo with synthetic or redacted data only. Do not submit personal, supplier, or commercially sensitive information.",
  ],
];

const procurementJourney = [
  ["Evaluate", "Starter", "Prove one buyer corridor with real suppliers, plots, and evidence before any procurement committee sign-off."],
  ["Pilot", "Starter → Growth", "Add reviewers and origins as evidence volume grows; server-side limits keep AI and storage spend predictable."],
  ["Scale", "Growth → Scale", "Expand into multi-region corridors with higher AI credits, more audit-pack exports, and signed webhook integrations."],
  ["Govern", "Scale + Enterprise", "Layer SSO-ready controls, ERP mapping, auditor workspaces, and custom retention for procurement and legal review."],
];

export default function PricingPage() {
  return (
    <PublicShell
      eyebrow="Illustrative pricing hypotheses"
      title="A starting point for customer discovery."
      copy="The prices and plan limits below are unvalidated product hypotheses for portfolio discussion. They are not an offer; paid plans and production service are not currently available. Do not submit payment information."
      hideDepth
    >
      <section className="mb-10 grid gap-5 md:grid-cols-3">
        {pricingPrinciples.map((principle) => (
          <article key={principle.title} className="rounded-sm bg-white p-6">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-400">Included</p>
            <h2 className="mt-8 text-3xl font-medium leading-none tracking-tighter">{principle.title}</h2>
            <p className="mt-5 text-sm font-medium leading-relaxed text-zinc-500">{principle.body}</p>
          </article>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {pricingPlans.map((plan) => (
          <article key={plan.id} className={`rounded-sm p-7 ${plan.featured ? "bg-green-950 text-white" : "bg-white"}`}>
            <p className="text-sm font-black uppercase tracking-[0.12em] opacity-60">{plan.name}</p>
            <p className="mt-8 space-font text-6xl tracking-tighter">${plan.price}</p>
            <p className="mt-2 text-sm opacity-60">illustrative / workspace / month</p>
            <h2 className="mt-8 text-3xl font-medium leading-none tracking-tighter">{plan.description}</h2>
            <p className="mt-5 text-sm font-medium leading-relaxed opacity-70">{plan.bestFor}</p>
            <p className="mt-5 text-sm font-medium opacity-70">{plan.limits}</p>
            <div className="mt-8 grid gap-3">
              {plan.features.map((feature) => (
                <p key={feature} className="flex items-start gap-2 border-t border-current/10 py-3 text-sm font-medium">
                <span className="mt-0.5 text-green-500">✓</span>
                {feature}
              </p>
              ))}
            </div>
            <div className="mt-8 grid gap-2">
              {plan.outcomes.map((outcome) => (
                <p key={outcome} className="text-sm font-medium leading-relaxed opacity-70">
                  {outcome}
                </p>
              ))}
            </div>
            <Link href="/signup" className="mt-8 center-item gap-2 rounded-full bg-green-900 px-5 py-4 text-xs font-black uppercase tracking-wider text-white">
              Explore the demo
              <ArrowUpRight className="size-4" />
            </Link>
          </article>
        ))}
      </div>

      <section className="mt-8 rounded-sm bg-white p-6">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="text-sm text-zinc-400 font-black uppercase tracking-[0.18em]">Plan comparison</p>
            <h2 className="mt-5 text-5xl font-medium leading-none tracking-tighter">
              Monetization enforced where value is created.
            </h2>
            <p className="mt-6 text-sm font-medium leading-relaxed text-zinc-500">
              Terravyr checks entitlements before creating suppliers, plots, evidence records,
              AI jobs, signed uploads, exports, API tokens, webhooks, and team invitations.
            </p>
          </div>
          <div className="overflow-x-auto lg:col-span-8">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-100 text-xs uppercase tracking-[0.16em] text-zinc-400">
                  <th className="py-4 font-black">Limit</th>
                  {pricingPlans.map((plan) => (
                    <th key={plan.id} className="py-4 font-black">{plan.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparisonRows.map(([label, key]) => (
                  <tr key={label} className="border-b border-zinc-100">
                    <td className="py-4 font-bold text-zinc-950">{label}</td>
                    {pricingPlans.map((plan) => {
                      const value = plan.usage[key];
                      const suffix = key === "storageGb" ? "GB" : key === "exports" || key === "aiCredits" ? "/mo" : "";
                      return (
                        <td key={plan.id} className="py-4 text-zinc-500">
                          {Number(value).toLocaleString("en")}{suffix}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <div className="mt-6 grid gap-4 md:grid-cols-5">
        {pricingAddOns.map((addOn) => (
          <div key={addOn.name} className="rounded-sm bg-white p-5">
            <p className="text-lg font-medium tracking-tighter">{addOn.name}</p>
            <p className="mt-5 space-font text-4xl tracking-tighter text-green-900">{addOn.price}</p>
            <p className="mt-3 text-xs font-medium leading-relaxed text-zinc-500">{addOn.detail}</p>
          </div>
        ))}
      </div>

      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Hypothetical adoption path</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">A possible path to test after validation.</h2>
        <ol className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {procurementJourney.map(([phase, plan, body], i) => (
            <li key={phase} className="rounded-sm bg-zinc-50 p-5">
              <span className="text-3xl font-medium leading-none tracking-tighter text-green-900">{String(i + 1).padStart(2, "0")}</span>
              <p className="mt-4 text-lg font-medium tracking-tighter text-zinc-950">{phase}</p>
              <p className="mt-1 text-[11px] font-black uppercase tracking-[0.16em] text-green-700">{plan}</p>
              <p className="mt-3 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-8 grid gap-6 lg:grid-cols-12">
        <div className="rounded-sm bg-green-950 p-7 text-white lg:col-span-5">
            <p className="text-sm text-green-100/60 font-black uppercase tracking-[0.18em]">Pricing hypothesis</p>
          <h2 className="mt-8 text-5xl font-medium leading-none tracking-tighter">
            Test value before setting commercial terms.
          </h2>
          <p className="mt-6 text-sm font-medium leading-relaxed text-green-50/70">
            Pricing, usage limits, and delivery costs still need to be tested with target buyers and modeled against real operating costs.
          </p>
          <Link href="/signup" className="mt-8 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-xs font-black uppercase tracking-wider text-green-950">
            Plan rollout <ArrowUpRight className="size-4" />
          </Link>
        </div>
        <div className="grid gap-4 lg:col-span-7">
          {faq.map(([question, answer]) => (
            <article key={question} className="rounded-sm bg-white p-6">
              <h3 className="text-2xl font-medium leading-none tracking-tighter">{question}</h3>
              <p className="mt-4 text-sm font-medium leading-relaxed text-zinc-500">{answer}</p>
            </article>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}
