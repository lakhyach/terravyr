import type { Metadata } from "next";
import { PublicShell } from "@/components/saas/PublicPages";

export const metadata: Metadata = {
  alternates: { canonical: "/docs/api" },
  title: "Terravyr API Docs | Suppliers, evidence, AI jobs, webhooks",
  description: "API documentation for supplier onboarding, evidence uploads, AI extraction jobs, semantic search, audit exports, and webhooks.",
};

const endpoints = [
  ["POST", "/api/suppliers", "Create supplier records inside an authenticated workspace."],
  ["POST", "/api/plots", "Register farm/plot geometry and risk metadata."],
  ["POST", "/api/uploads/sign", "Generate private signed evidence upload URLs."],
  ["POST", "/api/evidence", "Persist uploaded or extracted evidence documents."],
  ["POST", "/api/ai/jobs", "Queue an auditable AI extraction job."],
  ["POST", "/api/search/semantic", "Search workspace evidence with embeddings."],
  ["POST", "/api/exports/audit-pack", "Generate audit-pack export records."],
  ["POST", "/api/developers/webhooks", "Register signed outbound webhook endpoints."],
];

const apiControls = [
  ["Authentication", "Workspace sessions are HTTP-only; integration tokens are hashed at rest and scoped to specific API surfaces."],
  ["Entitlements", "Plan limits are checked before supplier writes, uploads, AI jobs, exports, webhooks, API tokens, and invitations are created."],
  ["Reliability", "Webhook deliveries use signatures, retries, delivery rows, and failed-state visibility for operational recovery."],
  ["AI governance", "AI routes store prompt versions, confidence, provider route, and reviewer-readable output contracts."],
];

export default function ApiDocsPage() {
  return (
    <PublicShell
      eyebrow="API Docs"
      title="Programmable evidence infrastructure."
      copy="Authenticated APIs use workspace sessions, scoped API keys, signed uploads, durable audit logs, and webhook delivery guarantees."
    >
      <div className="rounded-sm bg-green-950 p-6 text-white">
        {endpoints.map(([method, path, body]) => (
          <div key={path} className="grid gap-3 border-t border-white/10 py-5 text-sm font-medium md:grid-cols-12">
            <code className="text-green-200 md:col-span-2">{method}</code>
            <code className="md:col-span-4">{path}</code>
            <span className="text-green-50/70 md:col-span-6">{body}</span>
          </div>
        ))}
      </div>
      <section className="mt-8 grid gap-5 md:grid-cols-2">
        {apiControls.map(([title, body]) => (
          <article key={title} className="rounded-sm bg-white p-7">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">API control</p>
            <h2 className="mt-10 text-4xl font-medium leading-none tracking-tighter">{title}</h2>
            <p className="mt-5 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
          </article>
        ))}
      </section>
    </PublicShell>
  );
}
