import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PublicShell } from "@/components/saas/PublicPages";
import { BrandLogo } from "@/components/saas/BrandLogo";
import { integrations } from "@/lib/public-content";

export const metadata: Metadata = {
  alternates: { canonical: "/integrations" },
  title: "Terravyr Integration Code Paths",
  description: "Integration code in the Terravyr portfolio prototype. Provider setup and production connectivity are not implied.",
};

// Accurate monochrome monograms per provider (trademark-safe lettermarks).
const PROVIDER_MARK: Record<string, string> = {
  Stripe: "S",
  Razorpay: "R",
  PayPal: "PP",
  OpenAI: "OA",
  Groq: "G",
  "S3 / R2": "S3",
  PostHog: "PH",
  Sentry: "Se",
  Webhooks: "WH",
};

// Integration domains — the ecosystem framing behind the individual providers.
const categories = [
  ["Billing & payments", "Stripe, Razorpay, and PayPal handle subscription checkout, signed webhook verification, and plan persistence across US, EU, and India billing."],
  ["AI extraction", "A primary model with low-latency failover powers structured document extraction, streaming validation, embeddings, and semantic retrieval over evidence."],
  ["Evidence storage", "S3-compatible object storage holds documents behind short-lived signed URLs with workspace-scoped keys and versioned records."],
  ["Analytics & observability", "Product analytics and error monitoring track adoption, conversion, and runtime health across web, worker, and API surfaces."],
  ["Enterprise API & events", "Scoped API tokens and signed outbound webhooks sync readiness, evidence, and export state into ERP, procurement, ESG, and warehouse systems."],
];

// Authentication + webhook delivery lifecycle (matches the product's HMAC /
// replay / retry / dead-letter behaviour).
const webhookLifecycle = [
  ["Issue scoped token", "Create a least-privilege API token limited to the workspace and the operation types a system actually needs."],
  ["Register endpoint", "Add a webhook endpoint; Terravyr stores it per workspace with its signing secret encrypted at rest."],
  ["Emit signed event", "Every delivery carries an HMAC-SHA256 signature and timestamp so receivers can prove authenticity."],
  ["Verify & guard replays", "Receivers validate the signature and timestamp window to reject tampered or stale deliveries."],
  ["Retry with backoff", "Failed deliveries retry with exponential backoff and row claiming, so events are never lost or double-processed."],
  ["Dead-letter recovery", "Exhausted deliveries move to a dead-letter queue operators can inspect and replay."],
];

// Evidence-specific AI processing pipeline.
const aiPipeline = [
  ["Signed upload", "Evidence files upload directly to object storage through short-lived signed URLs, never through the app server."],
  ["Queued extraction", "An extraction job is queued with plan-aware AI-credit checks enforced before any provider cost is incurred."],
  ["Provider routing", "Requests route to the primary model with failover, so extraction continues during provider degradation."],
  ["Confidence & provenance", "Prompt version, model, confidence score, and source evidence are stored with every extraction result."],
  ["Reviewer validation", "Extractions stay reviewer-assistive — a human approves before output becomes buyer-facing evidence."],
  ["Export & sync", "Approved evidence flows into audit packs and signed webhook events for downstream systems."],
];

// Enterprise integration journey.
const integrationJourney = [
  ["Map source-of-record", "Identify where suppliers, plots, shipments, invoices, and emissions data already live."],
  ["Connect providers", "Wire billing, storage, AI, analytics, and observability into production workflows."],
  ["Sync via webhooks", "Push readiness, evidence, and export events into enterprise systems with scoped tokens."],
  ["Operate & monitor", "Watch delivery attempts, retries, dead-letters, and usage from operational dashboards."],
];

export default function IntegrationsPage() {
  return (
    <PublicShell
      eyebrow="Integrations"
      title="Integration concepts in the prototype."
      copy="The repository contains integration code for AI, storage, billing, analytics, monitoring, and webhooks. This list does not mean a provider is connected, healthy, or ready for production use."
      hideDepth
    >
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {integrations.map((integration) => (
          <article key={integration.name} className="group rounded-sm bg-white p-7">
            <div className="flex items-center justify-between gap-4">
              <BrandLogo name={integration.name} mark={PROVIDER_MARK[integration.name]} />
              <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">{integration.type}</p>
            </div>
            <h2 className="mt-8 text-4xl font-medium leading-none tracking-tighter">{integration.name}</h2>
            <p className="mt-5 text-sm font-medium leading-relaxed text-zinc-500">{integration.body}</p>
          </article>
        ))}
      </div>

      {/* Integration categories — the ecosystem behind individual providers */}
      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Platform ecosystem</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">Five integration domains, one evidence layer.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {categories.map(([title, body]) => (
            <article key={title} className="rounded-sm bg-zinc-50 p-5">
              <h3 className="text-2xl font-medium leading-none tracking-tighter text-zinc-950">{title}</h3>
              <p className="mt-4 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Authentication & webhook lifecycle */}
      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Authentication & webhook lifecycle</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">Signed events that downstream systems can trust.</h2>
        <ol className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {webhookLifecycle.map(([title, body], i) => (
            <li key={title} className="rounded-sm bg-zinc-50 p-5">
              <span className="text-3xl font-medium leading-none tracking-tighter text-green-900">{String(i + 1).padStart(2, "0")}</span>
              <p className="mt-4 text-lg font-medium tracking-tighter text-zinc-950">{title}</p>
              <p className="mt-2 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* AI processing pipeline */}
      <section className="mt-8 rounded-sm bg-green-950 p-7 text-white">
        <p className="text-sm text-green-100/60">AI processing pipeline</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">From signed upload to reviewer-approved evidence.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {aiPipeline.map(([title, body], i) => (
            <article key={title} className="rounded-sm bg-white/10 p-5">
              <span className="text-xs font-black uppercase tracking-[0.18em] text-green-100/50">Stage {i + 1}</span>
              <p className="mt-3 text-lg font-medium tracking-tighter">{title}</p>
              <p className="mt-2 text-sm font-medium leading-relaxed text-green-50/70">{body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Enterprise integration journey */}
      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Enterprise integration journey</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">Add the evidence layer without replacing your stack.</h2>
        <ol className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {integrationJourney.map(([title, body], i) => (
            <li key={title} className="rounded-sm bg-zinc-50 p-5">
              <span className="text-xs font-black uppercase tracking-[0.16em] text-zinc-300">Phase {i + 1}</span>
              <p className="mt-3 text-lg font-medium tracking-tighter text-zinc-950">{title}</p>
              <p className="mt-2 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Final integration CTA */}
      <section className="mt-8 rounded-sm bg-green-950 p-7 text-white">
        <p className="text-sm text-green-100/60">Build on Terravyr</p>
        <h2 className="mt-6 max-w-3xl text-5xl font-medium leading-none tracking-tighter">
          Programmable evidence infrastructure for your systems.
        </h2>
        <p className="mt-6 max-w-2xl text-sm font-medium leading-relaxed text-green-50/70">
          Start with signed exports, add scoped API tokens and webhooks, and sync readiness into the
          enterprise systems your teams already operate.
        </p>
        <div className="mt-8 flex flex-wrap gap-4">
          <Link href="/docs/api" className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-xs font-black uppercase tracking-wider text-green-950">
            Read the API docs <ArrowUpRight className="size-4" />
          </Link>
          <Link href="/contact" className="inline-flex items-center gap-2 rounded-full border border-green-700 px-6 py-3 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-1 hover:border-green-500">
            Talk to integration engineering <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
