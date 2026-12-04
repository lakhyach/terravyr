import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PublicShell } from "@/components/saas/PublicPages";

export const metadata: Metadata = {
  alternates: { canonical: "/docs" },
  title: "Terravyr Documentation",
  description:
    "Documentation for Terravyr workspace setup, evidence APIs, lifecycle intake, AI extraction, and audit-pack exports.",
};

const sections = [
  {
    title: "Workspace setup",
    body: "Create a workspace, invite suppliers, register plots, and upload evidence before exporting buyer-ready packs.",
  },
  {
    title: "Evidence APIs",
    body: "Authenticated APIs accept suppliers, plots, evidence documents, semantic search requests, and audit-pack exports.",
  },
  {
    title: "Lifecycle intake",
    body: "Public acquisition routes persist lead capture, demo scheduling, and support requests before authentication.",
  },
];

const endpoints = [
  ["POST", "/api/leads", "Capture a marketing lead and upsert by work email."],
  ["POST", "/api/demos", "Create a demo request and attach it to the lead record."],
  ["POST", "/api/support", "Create a categorized support request with severity."],
];

const onboardingRunbook = [
  ["Create workspace", "Collect company, commodity, region, target regulation, and buyer context during signup and onboarding."],
  ["Load operating data", "Create suppliers, plots, and evidence records from real corridor documents or signed uploads."],
  ["Run intelligence", "Use AI extraction, async jobs, streaming validation, and semantic search to find missing or weak evidence."],
  ["Export and sync", "Generate audit packs, create reports, and deliver signed webhook events into downstream systems."],
];

// Standard industry/regulatory definitions for acronyms used across the product.
const glossary: Array<[string, string]> = [
  ["EUDR", "EU Deforestation Regulation — EU rules requiring proof that listed commodities are deforestation-free and legally produced."],
  ["DDS", "Due Diligence Statement — the declaration an operator submits via TRACES NT for an EUDR consignment."],
  ["TRACES NT", "TRAde Control and Expert System (New Technology) — the EU Commission platform for submitting EUDR Due Diligence Statements."],
  ["Scope 3", "Value-chain (indirect) greenhouse-gas emissions, as defined by the GHG Protocol."],
  ["GFW", "Global Forest Watch — open platform providing deforestation and forest-change data."],
  ["MRV", "Measurement, Reporting, and Verification — the process for tracking and verifying environmental claims."],
  ["EORI", "Economic Operators Registration and Identification — the number identifying operators to EU customs."],
];

export default function DocsPage() {
  return (
    <PublicShell
      eyebrow="Docs"
      title="Build on Terravyr without losing audit context."
      copy="A compact documentation surface for onboarding, evidence flows, lifecycle intake, and authenticated integration work."
      hideDepth
    >
      <div className="grid gap-6 lg:grid-cols-3">
        {sections.map((section) => (
          <article key={section.title} className="rounded-sm bg-white p-7">
            <h2 className="text-3xl font-medium leading-none tracking-tighter">{section.title}</h2>
            <p className="mt-5 text-sm font-medium leading-relaxed text-zinc-500">{section.body}</p>
          </article>
        ))}
      </div>

      <section className="mt-8 rounded-sm bg-green-950 p-6 text-white">
        <p className="text-sm text-green-100/60">Public lifecycle endpoints</p>
        <div className="mt-6 grid gap-3">
          {endpoints.map(([method, path, body]) => (
            <div key={path} className="grid gap-3 border-t border-white/10 py-4 text-sm font-medium md:grid-cols-12">
              <code className="text-green-200 md:col-span-2">{method}</code>
              <code className="md:col-span-4">{path}</code>
              <span className="text-green-50/70 md:col-span-6">{body}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-8 grid gap-6 xl:grid-cols-12">
        <div className="rounded-sm bg-white p-6 xl:col-span-7">
          <p className="text-sm text-zinc-400">Example payload</p>
          <pre className="mt-5 overflow-x-auto rounded-sm bg-zinc-950 p-5 text-sm leading-relaxed text-green-50">
{`{
  "name": "Asha Raman",
  "email": "asha@company.com",
  "company": "Green Origin Exports",
  "commodity": "coffee",
  "region": "India",
  "source": "contact_page"
}`}
          </pre>
        </div>
        <div className="rounded-sm bg-white p-6 xl:col-span-5">
          <p className="text-sm text-zinc-400">Related pages</p>
          <div className="mt-6 grid gap-3">
            {[
              ["/roadmap", "Roadmap"],
              ["/changelog", "Changelog"],
              ["/help", "Help"],
            ].map(([href, label]) => (
              <Link
                key={href}
                href={href}
                className="flex items-center justify-between border-t border-zinc-100 py-4 text-sm font-medium text-zinc-600 transition hover:text-green-900"
              >
                {label}
                <ArrowUpRight className="size-4" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-sm text-zinc-400">Operator runbook</p>
        <div className="mt-6 grid gap-3">
          {onboardingRunbook.map(([title, body], index) => (
            <div key={title} className="grid gap-3 border-t border-zinc-100 py-4 text-sm font-medium md:grid-cols-12">
              <span className="text-zinc-300 md:col-span-2">0{index + 1}</span>
              <span className="font-bold text-zinc-950 md:col-span-3">{title}</span>
              <span className="leading-relaxed text-zinc-500 md:col-span-7">{body}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-sm text-zinc-400">Glossary</p>
        <h2 className="mt-2 text-3xl font-medium leading-none tracking-tighter">Key terms and acronyms</h2>
        <div className="mt-6 grid gap-3">
          {glossary.map(([term, definition]) => (
            <div key={term} className="grid gap-3 border-t border-zinc-100 py-4 text-sm font-medium md:grid-cols-12">
              <span className="font-bold text-zinc-950 md:col-span-3">{term}</span>
              <span className="leading-relaxed text-zinc-500 md:col-span-9">{definition}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-sm text-zinc-400">API categories</p>
        <h2 className="mt-2 text-3xl font-medium leading-none tracking-tighter">The authenticated surface area</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[
            ["Suppliers", "Create, read, and update workspace-scoped supplier records."],
            ["Plots", "Register plot boundaries and coordinates linked to suppliers."],
            ["Evidence", "Upload documents via signed URLs and read extraction results."],
            ["Reports & exports", "Generate audit packs and retrieve export history."],
            ["Webhooks", "Register signed endpoints and inspect delivery state."],
            ["Lifecycle intake", "Leads, demos, and support requests captured pre-auth."],
          ].map(([title, body]) => (
            <article key={title} className="rounded-sm bg-zinc-50 p-5">
              <h3 className="text-xl font-medium leading-none tracking-tighter text-zinc-950">{title}</h3>
              <p className="mt-3 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-sm text-zinc-400">Developer journey</p>
        <div className="mt-6 grid gap-3">
          {[
            ["Get a scoped token", "Create an API token limited to the workspace and operation scopes you need."],
            ["Read & write records", "Use the evidence APIs for suppliers, plots, documents, and exports."],
            ["Subscribe to webhooks", "Register a signed endpoint and verify HMAC signatures and timestamps."],
            ["Monitor deliveries", "Track retries and dead-letter state from the developer console."],
          ].map(([title, body], index) => (
            <div key={title} className="grid gap-3 border-t border-zinc-100 py-4 text-sm font-medium md:grid-cols-12">
              <span className="text-zinc-300 md:col-span-2">0{index + 1}</span>
              <span className="font-bold text-zinc-950 md:col-span-3">{title}</span>
              <span className="leading-relaxed text-zinc-500 md:col-span-7">{body}</span>
            </div>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}
