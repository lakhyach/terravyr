import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PublicCard, PublicShell } from "@/components/saas/PublicPages";

export const metadata: Metadata = {
  alternates: { canonical: "/enterprise" },
  title: "Enterprise Workflow Concepts",
  description:
    "Illustrative enterprise workflow concepts for the Terravyr portfolio prototype. No enterprise service is currently offered.",
};

export default function EnterprisePage() {
  const enterpriseLayers = [
    ["Governance", "Workspace RBAC, audit logs, invite controls, retention planning, DPA preparation, and evidence export history."],
    ["Integration", "Scoped API tokens, signed outbound webhooks, ERP handoffs, procurement triggers, and analytics events."],
    ["Operations", "Monthly evidence health reviews, supplier-risk escalations, AI usage monitoring, and buyer-readiness dashboards."],
  ];

  const implementationSteps = [
    ["01", "Discovery sprint", "Map corridor scope, buyer evidence requirements, supplier field taxonomies, role assignments, and integration surfaces in the first week."],
    ["02", "Supplier and plot import", "Bulk-import supplier records, plot coordinates, commodity lanes, and existing documentation into workspace-controlled operating lanes."],
    ["03", "Evidence review configuration", "Configure review queues, AI extraction profiles, export templates, SSO-ready controls, and webhook scopes for production use."],
    ["04", "First readiness review", "Run the first evidence health review, resolve missing-field gaps, generate a controlled audit-pack export, and establish a weekly rhythm."],
  ];

  const enterpriseFaqs = [
    [
      "What does enterprise onboarding include?",
      "A structured two-week implementation sprint covering corridor discovery, supplier import, role configuration, review queue setup, webhook activation, and the first audit-pack export. Terravyr provides a dedicated success manager for the sprint and first-quarter check-ins.",
    ],
    [
      "Can auditors and third-party reviewers access evidence?",
      "Yes. Auditor workspaces give controlled read-only access to evidence packs, reviewer notes, plot registers, and export history. Auditors never see billing, team management, or internal workspace settings.",
    ],
    [
      "How does Terravyr integrate with ERP and procurement systems?",
      "Through scoped API tokens and signed outbound webhooks. Events including supplier status changes, evidence extractions, and report exports can trigger procurement, ESG, and warehouse systems without exposing workspace internals.",
    ],
    [
      "What compliance frameworks does Terravyr support?",
      "EUDR (EU Deforestation Regulation), Scope 3 supplier evidence, regenerative agriculture MRV, and custom audit templates for buyer-specific due diligence requirements.",
    ],
    [
      "How is data governance managed at the enterprise level?",
      "Enterprises control data retention policies, evidence residency zones, workspace-level RBAC, export history, and DPA documentation. All AI extraction outputs, reviewer decisions, and export events are logged with workspace provenance.",
    ],
    [
      "What happens when usage exceeds plan limits?",
      "Usage limits are enforced server-side before the operation is permitted. Administrators receive warning notifications before limits are reached. Enterprise plans include custom limit discussions for high-volume corridors.",
    ],
  ];

  return (
    <PublicShell
      eyebrow="Enterprise"
      title="Enterprise workflow ideas for future validation."
      copy="This page describes product ideas only. Terravyr has no enterprise customers, onboarding service, security pack, or live pilot offer at this stage."
      hideDepth
    >
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        <PublicCard title="Implementation sprint" body="Two-week supplier import, commodity mapping, and buyer-report configuration." />
        <PublicCard title="ERP integration" body="Connect procurement, traceability, warehouse, and ESG reporting systems through APIs and webhooks." />
        <PublicCard title="Auditor workspace" body="Controlled read-only access, evidence packs, reviewer comments, and export history." />
        <PublicCard title="Data governance" body="Custom retention, residency, SSO, API scopes, and workspace-level controls." />
      </div>
      <section className="mt-8 grid gap-6 lg:grid-cols-3">
        {enterpriseLayers.map(([title, body]) => (
          <article key={title} className="rounded-sm bg-white p-7">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Enterprise layer</p>
            <h2 className="mt-10 text-4xl font-medium leading-none tracking-tighter">{title}</h2>
            <p className="mt-5 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
          </article>
        ))}
      </section>
      <section className="mt-8 rounded-sm bg-green-950 p-7 text-white">
        <p className="text-sm text-green-100/60">Procurement outcome</p>
        <h2 className="mt-8 max-w-4xl text-6xl font-medium leading-none tracking-tighter">
          Give buyers and auditors the same evidence story your operators use every week.
        </h2>
        <p className="mt-6 max-w-2xl text-sm font-medium leading-relaxed text-green-50/70">
          Terravyr keeps the operational workflow, AI outputs, exports, billing state,
          and integration events aligned so enterprise rollouts do not fracture into side systems.
        </p>
      </section>
      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Implementation cadence</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">From corridor discovery to first audit pack in two weeks.</h2>
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          {implementationSteps.map(([num, title, body]) => (
            <article key={title} className="grid gap-4 border-t border-zinc-100 pt-6">
              <div className="flex items-start gap-5">
                <span className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">{num}</span>
                <div>
                  <h3 className="text-2xl font-medium leading-none tracking-tighter">{title}</h3>
                  <p className="mt-3 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Enterprise FAQ</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">Common enterprise questions.</h2>
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          {enterpriseFaqs.map(([question, answer]) => (
            <article key={question} className="border-t border-zinc-100 pt-6">
              <h3 className="text-lg font-medium leading-tight tracking-tight text-zinc-900">{question}</h3>
              <p className="mt-3 text-sm font-medium leading-relaxed text-zinc-500">{answer}</p>
            </article>
          ))}
        </div>
      </section>
      <div className="mt-8 flex flex-wrap gap-4">
        <Link
          href="/signup"
          className="center-item gap-2 rounded-full bg-green-900 px-8 py-4 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-1 hover:bg-green-800"
        >
          Request enterprise demo <ArrowUpRight className="size-4" />
        </Link>
        <Link
          href="/pricing"
          className="center-item gap-2 rounded-full border border-zinc-200 bg-white px-8 py-4 text-xs font-black uppercase tracking-wider text-green-900 transition-all hover:-translate-y-1 hover:border-green-900"
        >
          View Scale plan
        </Link>
      </div>
    </PublicShell>
  );
}
