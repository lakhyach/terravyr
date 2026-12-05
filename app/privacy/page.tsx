import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/saas/PublicPages";

export const metadata: Metadata = {
  alternates: { canonical: "/privacy" },
  title: "Privacy Policy | Prototype notice",
  description:
    "How Terravyr collects, uses, stores, and protects personal and workspace data, and the rights available to individuals under GDPR, UK GDPR, and CCPA.",
};

const LAST_UPDATED = "Prototype draft — 4 December 2026";

const sections: Array<{ heading: string; body: React.ReactNode }> = [
  {
    heading: "1. Overview",
    body: (
      <p>
        This Privacy Policy explains how Terravyr (&quot;Terravyr&quot;, &quot;we&quot;, &quot;us&quot;) handles
        personal data when you visit our website, create a workspace, or use the product. We aim to collect only the
        data needed to operate the service and to keep that data under the control of the customer workspace that owns
        it.
      </p>
    ),
  },
  {
    heading: "2. Data controller and roles",
    body: (
      <p>
        For account and website data (for example, the person who registers a workspace), Terravyr acts as a data
        controller. For supplier, plot, evidence, and other records that a customer uploads into their workspace,
        Terravyr acts as a data processor and handles that data under the customer&apos;s documented instructions and the
        applicable Data Processing Addendum. Privacy questions can be sent to{" "}
        <a className="underline" href="mailto:lakhya.support@gmail.com">lakhya.support@gmail.com</a>.
      </p>
    ),
  },
  {
    heading: "3. Information we collect",
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li><strong>Account information:</strong> name, work email, password (stored only as a salted hash), workspace name, role, and profile preferences such as timezone and language.</li>
        <li><strong>Workspace content:</strong> supplier records, plot and geolocation data, uploaded evidence documents, AI extraction outputs, reports, and activity logs that customers create or upload.</li>
        <li><strong>Billing information:</strong> subscription plan, usage counters, and payment-provider references. Card details are handled by our payment processors; Terravyr does not store raw card numbers.</li>
        <li><strong>Usage and device data:</strong> pages viewed, basic device/browser information, and approximate origin derived from request metadata, used for product analytics and security.</li>
        <li><strong>Support and sales requests:</strong> the contact details and message content you submit through our forms.</li>
      </ul>
    ),
  },
  {
    heading: "4. How we use information",
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li>To provide and operate the product, including evidence workflows, AI-assisted extraction, reporting, and exports.</li>
        <li>To authenticate users, secure accounts, prevent abuse, and enforce plan limits.</li>
        <li>To process billing and manage subscriptions.</li>
        <li>To provide support and respond to sales, security, and legal inquiries.</li>
        <li>To understand product usage and improve reliability and performance.</li>
        <li>To meet legal, regulatory, and audit obligations.</li>
      </ul>
    ),
  },
  {
    heading: "5. Cookies and similar technologies",
    body: (
      <p>
        We use a small number of first-party cookies that are strictly necessary for sign-in and security, plus a
        first-party analytics cookie used to measure page views. We do not use third-party advertising cookies. You can
        review and manage your choices at any time. See our{" "}
        <Link className="underline" href="/cookies">Cookie Policy</Link> for the full list and instructions.
      </p>
    ),
  },
  {
    heading: "6. Legal bases for processing (GDPR / UK GDPR)",
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li><strong>Contract:</strong> to deliver the service you have subscribed to.</li>
        <li><strong>Legitimate interests:</strong> to secure the service, prevent abuse, and improve the product, balanced against your rights.</li>
        <li><strong>Consent:</strong> where required for non-essential analytics, which you can withdraw at any time.</li>
        <li><strong>Legal obligation:</strong> where we must retain or disclose data to comply with the law.</li>
      </ul>
    ),
  },
  {
    heading: "7. International transfers",
    body: (
      <p>
        Terravyr and its subprocessors may process data in regions outside your own. Where data is transferred
        internationally, we rely on appropriate safeguards such as standard contractual clauses and provider data
        processing terms. The current subprocessor list and processing regions are published in our{" "}
        <Link className="underline" href="/dpa">Data Processing Addendum</Link>.
      </p>
    ),
  },
  {
    heading: "8. Security",
    body: (
      <p>
        We apply technical and organizational measures including encryption in transit, encryption at rest provided by
        our hosting and storage providers, workspace-scoped access controls, hashed credentials, audit logging, and
        rate limiting. More detail is available on our{" "}
        <Link className="underline" href="/security">Security</Link> page. No method of transmission or storage is
        completely secure, and we cannot guarantee absolute security.
      </p>
    ),
  },
  {
    heading: "9. Data retention",
    body: (
      <p>
        We retain workspace data for the duration of the subscription and a grace period after cancellation, after which
        it is deleted unless a longer period is required for audit or legal obligations. Customers can configure
        retention on eligible plans and can request deletion. Retention and deletion timelines are described in the{" "}
        <Link className="underline" href="/dpa">Data Processing Addendum</Link>.
      </p>
    ),
  },
  {
    heading: "10. Your rights",
    body: (
      <p>
        Depending on your location, you may have rights to access, correct, export, delete, or restrict the processing
        of your personal data, and to object to certain processing. Workspace owners can export and delete workspace
        data from account settings. To exercise any right, contact{" "}
        <a className="underline" href="mailto:lakhya.support@gmail.com">lakhya.support@gmail.com</a>. You also have the right to
        lodge a complaint with your local data protection authority.
      </p>
    ),
  },
  {
    heading: "11. GDPR and UK GDPR",
    body: (
      <p>
        For individuals in the EEA and the UK, Terravyr supports data subject requests including access, rectification,
        erasure, portability, and restriction. A Data Processing Addendum is available to customers on paid plans and
        lists subprocessors and transfer safeguards.
      </p>
    ),
  },
  {
    heading: "12. California privacy (CCPA/CPRA)",
    body: (
      <p>
        If you are a California resident, you may request disclosure of the categories of personal information we
        collect, request deletion, and opt out of any sale or sharing of personal information. Terravyr does not sell
        personal information. To make a request, contact{" "}
        <a className="underline" href="mailto:lakhya.support@gmail.com">lakhya.support@gmail.com</a>.
      </p>
    ),
  },
  {
    heading: "13. Children's privacy",
    body: (
      <p>
        Terravyr is a business product intended for organizations and is not directed to children. We do not knowingly
        collect personal data from anyone under 16. If you believe a child has provided us data, contact us and we will
        delete it.
      </p>
    ),
  },
  {
    heading: "14. Changes to this policy",
    body: (
      <p>
        We may update this policy to reflect changes to the product, the law, or our practices. Material changes will be
        communicated through the product or by email. The date below indicates the most recent update.
      </p>
    ),
  },
  {
    heading: "15. Contact",
    body: (
      <p>
        Privacy questions and requests:{" "}
        <a className="underline" href="mailto:lakhya.support@gmail.com">lakhya.support@gmail.com</a>. General support:{" "}
        <a className="underline" href="mailto:lakhya.support@gmail.com">lakhya.support@gmail.com</a>. Mailing address: Dibrugarh, Assam, India.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <PublicShell
      eyebrow="Prototype notice"
      title="Privacy information for evaluation only."
      copy="This page is a draft for a future service and does not describe a verified production deployment. Avoid entering personal, supplier, or commercially sensitive data into the portfolio prototype."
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
