import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/saas/PublicPages";

export const metadata: Metadata = {
  alternates: { canonical: "/billing-policy" },
  title: "Billing & Refund Policy",
  description:
    "How Terravyr billing works: cycles, renewals, cancellation, refund eligibility, proration, invoices, taxes, trials, and enterprise contracts.",
};

const LAST_UPDATED = "June 2026";

const sections: Array<{ heading: string; body: React.ReactNode }> = [
  {
    heading: "Billing cycle",
    body: (
      <p>
        Subscriptions are billed in advance on a recurring basis — monthly or annually, depending on the cadence you
        choose at checkout. Each plan includes defined limits for seats, suppliers, plots, storage, AI credits, and API
        usage, shown on the <Link className="underline" href="/pricing">Pricing</Link> page and in your billing settings.
      </p>
    ),
  },
  {
    heading: "Renewals",
    body: (
      <p>
        Subscriptions renew automatically at the end of each billing period using your selected payment method, until
        cancelled. We bill through our payment processors (Stripe, Razorpay, or PayPal depending on region).
      </p>
    ),
  },
  {
    heading: "Cancellation",
    body: (
      <p>
        You can cancel at any time from your workspace billing settings. Cancellation stops future renewals. Your plan
        remains active until the end of the current paid period, after which the workspace reverts to limited access.
        Your data remains available to export during the grace period described in the{" "}
        <Link className="underline" href="/dpa">Data Processing Addendum</Link>.
      </p>
    ),
  },
  {
    heading: "Refund eligibility",
    body: (
      <p>
        Subscription charges are generally non-refundable, including for partial periods, except where a refund is
        required by applicable law. If you believe you were charged in error, contact{" "}
        <a className="underline" href="mailto:lakhya.support@gmail.com">lakhya.support@gmail.com</a> and we will review the
        request.
      </p>
    ),
  },
  {
    heading: "Plan changes and proration",
    body: (
      <p>
        You can upgrade or downgrade between plans. Upgrades take effect immediately and unlock higher limits;
        downgrades can be scheduled to take effect at the end of the current period. Where your payment processor
        supports proration, mid-cycle changes are prorated accordingly.
      </p>
    ),
  },
  {
    heading: "Invoices",
    body: (
      <p>
        Invoices and payment history are available through your payment provider&apos;s billing records, accessible from
        your workspace billing settings. Contact <a className="underline" href="mailto:lakhya.support@gmail.com">lakhya.support@gmail.com</a> if
        you need a specific invoice.
      </p>
    ),
  },
  {
    heading: "Taxes",
    body: (
      <p>
        Listed prices exclude applicable taxes unless stated otherwise. Any sales, use, VAT/GST, or similar taxes are
        added where required and are your responsibility, except for taxes based on Terravyr&apos;s net income.
      </p>
    ),
  },
  {
    heading: "Trials",
    body: (
      <p>
        Where a free trial is offered, it provides limited access for evaluation. Unless you select a paid plan, a trial
        does not automatically convert into a paid subscription that charges your card without your action.
      </p>
    ),
  },
  {
    heading: "Enterprise contracts",
    body: (
      <p>
        Enterprise customers may purchase under a separate order form or agreement with custom limits, invoicing terms,
        and, where agreed, availability commitments. Contact{" "}
        <a className="underline" href="mailto:lakhya.support@gmail.com">lakhya.support@gmail.com</a> to discuss enterprise terms.
      </p>
    ),
  },
];

export default function BillingPolicyPage() {
  return (
    <PublicShell
      eyebrow="Billing & Refunds"
      title="Billing & Refund Policy"
      copy="How billing, renewals, cancellation, refunds, invoices, taxes, and trials work at Terravyr."
    >
      <p className="text-sm font-medium text-zinc-400">Last updated: {LAST_UPDATED}</p>
      <div className="mt-8 grid gap-8">
        {sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-2xl font-semibold tracking-tight text-zinc-950">{section.heading}</h2>
            <div className="mt-3 text-sm font-medium leading-relaxed text-zinc-600">{section.body}</div>
          </section>
        ))}
      </div>
    </PublicShell>
  );
}
