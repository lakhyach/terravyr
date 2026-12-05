import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/saas/PublicPages";

export const metadata: Metadata = {
  title: "Terms of Service | Draft",
  description:
    "The terms governing use of Terravyr, including accounts, subscriptions, billing, cancellation, refunds, customer data ownership, AI usage, and liability.",
};

const LAST_UPDATED = "Prototype draft — 4 December 2026";

const sections: Array<{ heading: string; body: React.ReactNode }> = [
  {
    heading: "1. Agreement",
    body: (
      <p>
        These Terms of Service (&quot;Terms&quot;) govern access to and use of the Terravyr product, websites, and APIs
        (the &quot;Service&quot;). By creating a workspace or using the Service you agree to these Terms. If you are
        agreeing on behalf of an organization, you represent that you are authorized to bind that organization.
      </p>
    ),
  },
  {
    heading: "2. Accounts",
    body: (
      <p>
        You must provide accurate registration information and keep your credentials secure. You are responsible for
        activity under your account and for the members you invite to your workspace. Notify us promptly of any
        unauthorized access at <a className="underline" href="mailto:lakhya.support@gmail.com">lakhya.support@gmail.com</a>.
      </p>
    ),
  },
  {
    heading: "3. Acceptable use",
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li>Do not use the Service unlawfully or to infringe the rights of others.</li>
        <li>Do not upload malware, attempt to breach security, or interfere with other customers&apos; use.</li>
        <li>Do not reverse engineer, resell, or exceed the usage limits of your plan except through authorized upgrades.</li>
        <li>You are responsible for ensuring you have the right to upload supplier and third-party data into your workspace.</li>
      </ul>
    ),
  },
  {
    heading: "4. Subscriptions and billing",
    body: (
      <p>
        The Service is sold as a subscription by plan, with limits on seats, suppliers, plots, storage, AI credits, and
        API usage. Fees are billed in advance on a recurring monthly or annual cycle through our payment processors and
        renew automatically until cancelled. Plan details and limits are shown on the{" "}
        <Link className="underline" href="/pricing">Pricing</Link> page and in your workspace billing settings.
      </p>
    ),
  },
  {
    heading: "5. Taxes",
    body: (
      <p>
        Stated prices exclude taxes unless otherwise indicated. You are responsible for any applicable sales, use,
        VAT/GST, or similar taxes, except for taxes based on our net income.
      </p>
    ),
  },
  {
    heading: "6. Cancellation and refunds",
    body: (
      <p>
        You can cancel at any time from your billing settings. Cancellation stops future renewals; access continues
        until the end of the current paid period, after which the workspace reverts to limited access. Charges are
        generally non-refundable except where required by law. For billing questions or to request a review, contact{" "}
        <a className="underline" href="mailto:lakhya.support@gmail.com">lakhya.support@gmail.com</a>. Full details are in our{" "}
        <Link className="underline" href="/billing-policy">Billing &amp; Refund Policy</Link>.
      </p>
    ),
  },
  {
    heading: "7. Availability",
    body: (
      <p>
        We work to keep the Service available and reliable, but it is provided on an &quot;as available&quot; basis.
        Specific availability commitments, where offered, are set out in a separate enterprise agreement.
      </p>
    ),
  },
  {
    heading: "8. Intellectual property",
    body: (
      <p>
        Terravyr and its licensors own the Service, including all software, designs, and trademarks. These Terms grant
        you a limited, non-exclusive, non-transferable right to use the Service during your subscription. You retain all
        rights to the data you upload.
      </p>
    ),
  },
  {
    heading: "9. Customer data",
    body: (
      <p>
        You own the supplier, plot, evidence, and other records you upload (&quot;Customer Data&quot;). You grant
        Terravyr the rights needed to host and process Customer Data to provide the Service. You are responsible for the
        accuracy of Customer Data and for obtaining any permissions required to upload it. Our handling of Customer Data
        is described in the <Link className="underline" href="/privacy">Privacy Policy</Link> and{" "}
        <Link className="underline" href="/dpa">Data Processing Addendum</Link>.
      </p>
    ),
  },
  {
    heading: "10. AI-assisted features",
    body: (
      <p>
        The Service uses AI to assist with extraction, summarization, and review. AI outputs are provided to support
        human review and may contain errors; they do not constitute legal, regulatory, or auditor advice and must be
        reviewed before being relied upon. You remain responsible for verifying compliance outputs before sharing them.
      </p>
    ),
  },
  {
    heading: "11. Termination",
    body: (
      <p>
        You may stop using the Service and cancel at any time. We may suspend or terminate access for material breach of
        these Terms, non-payment, or unlawful use. On termination, you may export your data during the applicable grace
        period described in the <Link className="underline" href="/dpa">DPA</Link>, after which it is deleted.
      </p>
    ),
  },
  {
    heading: "12. Disclaimers",
    body: (
      <p>
        Except as expressly stated, the Service is provided &quot;as is&quot; without warranties of any kind, whether
        express or implied, including fitness for a particular purpose, merchantability, and non-infringement. Terravyr
        does not warrant that the Service will be uninterrupted or error-free.
      </p>
    ),
  },
  {
    heading: "13. Limitation of liability",
    body: (
      <p>
        To the maximum extent permitted by law, Terravyr will not be liable for indirect, incidental, special,
        consequential, or punitive damages, or for lost profits or data. Our aggregate liability arising from the
        Service will not exceed the amounts paid by you for the Service in the twelve months preceding the claim.
      </p>
    ),
  },
  {
    heading: "14. Governing law",
    body: (
      <p>
        These Terms are governed by the laws of the jurisdiction in which Terravyr is established, without regard to
        conflict-of-laws rules. The specific governing law and venue may be set out in an enterprise agreement where
        applicable.
      </p>
    ),
  },
  {
    heading: "15. Changes and contact",
    body: (
      <p>
        We may update these Terms; material changes will be communicated through the product or by email and take effect
        on the date posted. Questions about these Terms:{" "}
        <a className="underline" href="mailto:lakhya.support@gmail.com">lakhya.support@gmail.com</a>. Mailing address: Dibrugarh, Assam, India.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <PublicShell
      eyebrow="Draft only"
      title="Draft terms for a future service."
      copy="Terravyr is a portfolio-stage prototype. This draft has not been reviewed for a launched service and is not legal advice or a signed customer agreement. Paid production access is not currently offered."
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
