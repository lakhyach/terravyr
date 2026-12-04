import type { Metadata } from "next";
import { PublicShell } from "@/components/saas/PublicPages";

export const metadata: Metadata = {
  alternates: { canonical: "/roadmap" },
  title: "Terravyr Product Hypotheses",
  description:
    "Terravyr roadmap from evidence capture and supplier onboarding to buyer collaboration, auditor workflows, and trade infrastructure.",
};

const innovationThemes = [
  ["Deeper intelligence", "Move from extraction to forecasting — risk, readiness, and benchmarks that anticipate buyer pressure."],
  ["Operational intelligence view", "Make the environmental twin more informative: historical replay, satellite timelines, and climate overlays."],
  ["Enterprise depth", "SSO, multi-workspace governance, auditor workspaces, and regional residency for global rollouts."],
  ["Open ecosystem", "A public API, richer webhooks, and partner integrations so evidence flows everywhere it is needed."],
];

const feedbackProcess = [
  ["Signal", "Customer requests, support themes, and corridor blockers are captured against real records."],
  ["Prioritize", "We weigh impact on readiness, risk, and trust over raw feature count."],
  ["Build & verify", "Changes ship behind verification and land in the changelog with context."],
  ["Follow up", "Requesters hear when the capability they asked for is available."],
];

const roadmap = [
  {
    horizon: "Implemented in prototype",
    items: [
      "Supplier and plot register with geolocation evidence",
      "AI document extraction with confidence scoring and reviewer queues",
      "Audit-pack PDF and XLSX export paths",
      "EUDR and Scope 3 compliance dashboards",
      "Webhook delivery with HMAC signing and retry queue",
      "Scoped API tokens for ERP and procurement integrations",
      "Supplier portal for direct evidence submission",
      "Usage metering and plan enforcement across all tiers",
    ],
  },
  {
    horizon: "Next",
    items: [
      "Public API v1 with OpenAPI specification",
      "Buyer-specific evidence pack templates and export sharing",
      "Lifecycle triage console for acquisition and support routing",
      "Webhook delivery history and replay console",
      "Supplier self-service evidence portal (multi-commodity)",
    ],
  },
  {
    horizon: "Later",
    items: [
      "Satellite deforestation monitoring integration",
      "Corridor benchmark intelligence and risk scoring",
      "Auditor review workspaces with comment threads",
      "Multi-workspace enterprise contracts",
      "Multi-region data residency controls",
      "Mobile app for offline evidence capture",
    ],
  },
];

export default function RoadmapPage() {
  return (
    <PublicShell
      eyebrow="Roadmap"
      title="The product path from evidence capture to trade infrastructure."
      copy="This is a product hypothesis list, not a delivery commitment. Implemented code paths are not necessarily deployed, production-tested, or customer-validated."
      hideDepth
    >
      <div className="grid gap-5 lg:grid-cols-3">
        {roadmap.map((column) => (
          <article key={column.horizon} className="rounded-sm bg-white p-7">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">// {column.horizon}</p>
            <div className="mt-8 grid gap-4">
              {column.items.map((item) => (
                <p key={item} className="border-t border-zinc-100 pt-4 text-sm font-medium leading-relaxed text-zinc-600">
                  {item}
                </p>
              ))}
            </div>
          </article>
        ))}
      </div>

      {/* Innovation themes */}
      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Innovation themes</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">The directions behind the dates.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {innovationThemes.map(([title, body]) => (
            <article key={title} className="rounded-sm bg-zinc-50 p-5">
              <h3 className="text-xl font-medium leading-none tracking-tighter text-zinc-950">{title}</h3>
              <p className="mt-3 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Feedback process */}
      <section className="mt-8 rounded-sm bg-green-950 p-7 text-white">
        <p className="text-sm text-green-100/60">Proposed validation loop</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">Use customer evidence to decide what to build.</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {feedbackProcess.map(([title, body], i) => (
            <li key={title} className="rounded-sm bg-white/10 p-5">
              <span className="text-xs font-black uppercase tracking-[0.18em] text-green-100/50">Step {i + 1}</span>
              <p className="mt-3 text-lg font-medium tracking-tighter">{title}</p>
              <p className="mt-2 text-sm font-medium leading-relaxed text-green-50/70">{body}</p>
            </li>
          ))}
        </ol>
      </section>
    </PublicShell>
  );
}
