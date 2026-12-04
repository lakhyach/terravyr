import { solutions } from "@/lib/solution-content";

export const publicRoutes = [
  "/",
  "/about",
  "/billing-policy",
  "/blog",
  "/careers",
  "/case-studies",
  "/changelog",
  "/contact",
  "/cookies",
  "/customers",
  "/demo",
  "/docs",
  "/docs/api",
  "/docs/eudr-registration",
  "/dpa",
  "/enterprise",
  "/help",
  "/integrations",
  "/journal",
  "/pricing",
  "/privacy",
  "/resources",
  "/roadmap",
  "/search",
  "/security",
  "/services",
  "/solutions",
  "/status",
  "/support",
  "/terms",
  "/trust",
] as const;

export const articles = [
  {
    slug: "eudr-2026-evidence-readiness",
    title: "EUDR 2026 readiness starts with evidence architecture, not spreadsheets",
    category: "EUDR",
    date: "2026-05-24",
    summary:
      "A practical operating model for geolocation, supplier declarations, due diligence statements, and audit-ready evidence before EUDR enforcement pressure lands.",
    body:
      "The EUDR operating burden is shifting toward verifiable supplier evidence, stable plot registers, and defensible handoffs between exporters, importers, and buyers. Terravyr treats those records as infrastructure: every supplier, plot, document, AI extraction, export, and webhook is part of the same audit trail.",
    sections: [
      "Start with a stable supplier identity model so buyer requests, plot registers, legality declarations, and evidence uploads resolve to the same operating record.",
      "Move geolocation review upstream. Waiting until shipment approval creates pressure to accept incomplete polygons, weak legality files, or unverifiable declarations.",
      "Use exports as a repeatable operating artifact: each audit pack should show what evidence existed, who reviewed it, which AI prompt version assisted it, and what remains unresolved.",
    ],
  },
  {
    slug: "scope-3-supplier-data-quality",
    title: "Scope 3 programs need supplier-specific data loops",
    category: "Scope 3",
    date: "2026-05-24",
    summary:
      "How procurement teams can move from annual averages toward supplier-specific emissions evidence, quality scoring, and repeatable review cycles.",
    body:
      "The GHG Protocol Scope 3 Standard pushes companies toward value-chain visibility, but the difficult work is operational: requesting supplier data, normalizing documents, scoring confidence, and preserving the provenance of every update. Terravyr turns that work into a managed workflow instead of a reporting scramble.",
    sections: [
      "Supplier-specific evidence becomes useful when procurement, sustainability, and finance can see exactly which values are sourced, estimated, missing, or under review.",
      "The strongest programs pair document collection with confidence scoring, reviewer notes, emissions-factor metadata, and recurring refresh cycles.",
      "Terravyr gives teams a workspace where Scope 3 inputs are searchable, exportable, and connected to supplier actions instead of isolated annual forms.",
    ],
  },
  {
    slug: "ai-document-extraction-climate-compliance",
    title: "AI extraction is useful only when reviewers can audit it",
    category: "AI Operations",
    date: "2026-05-24",
    summary:
      "Production AI for compliance needs prompt versions, confidence scoring, source evidence, retries, and reviewer judgment instead of ungrounded summaries.",
    body:
      "Climate-compliance AI cannot behave like a decorative chatbot. Terravyr routes extraction through queued jobs, stores prompt versions and confidence, preserves evidence versions, and keeps reviewers in control of what becomes buyer-facing proof.",
    sections: [
      "Every extraction should store input provenance, model route, prompt version, confidence, missing evidence, and reviewer status before it becomes part of an audit pack.",
      "Provider failover is useful only when the output contract stays stable. Terravyr validates structured extraction responses before saving them into the evidence graph.",
      "Usage caps protect margins and customer trust by blocking over-limit AI calls before provider spend is incurred.",
    ],
  },
];

export const caseStudies = [
  {
    title: "Coffee exporter prepares an EUDR corridor",
    industry: "Coffee · India to EU",
    result: "Pilot blueprint for buyer-ready evidence",
    summary:
      "A mid-market exporter centralizes farmer IDs, plot coordinates, legality documents, and buyer evidence requests into one traceable operating layer.",
    workflow: [
      "Imported supplier records from buyer spreadsheets and cooperative registers.",
      "Mapped plot coordinates, legality declarations, and harvest notes to each supplier.",
      "Generated repeatable buyer audit packs with evidence status, missing items, and review history.",
    ],
    metrics: ["Supplier identity", "Plot geolocation", "Buyer audit pack"],
  },
  {
    title: "Cocoa processor standardizes supplier-risk review",
    industry: "Cocoa · West Africa",
    result: "Repeatable risk-review operating model",
    summary:
      "Procurement and sustainability teams use AI extraction and reviewer queues to identify missing plot evidence before shipment approval.",
    workflow: [
      "Standardized supplier-risk review around plot boundaries and legality files.",
      "Used AI extraction to flag unsupported claims and incomplete documents.",
      "Created an escalation rhythm for blocked suppliers before container booking.",
    ],
    metrics: ["Risk queue", "AI extraction review", "Blocked-supplier escalation"],
  },
  {
    title: "Global ingredient buyer unifies Scope 3 supplier evidence",
    industry: "Food ingredients · Global",
    result: "Enterprise supplier-evidence workflow",
    summary:
      "Regional sourcing teams maintain consistent document, emissions, and export history while enterprise systems consume updates through webhooks.",
    workflow: [
      "Created shared operating rules for supplier evidence quality across regions.",
      "Connected report exports and webhook events to internal procurement systems.",
      "Tracked monthly evidence freshness and missing-field risk for executive reviews.",
    ],
    metrics: ["Shared controls", "Webhook events", "Monthly evidence refresh"],
  },
];

export const integrations = [
  {
    name: "Stripe",
    type: "Billing",
    body: "Subscription checkout, webhook verification, customer records, and plan persistence for workspace billing.",
  },
  {
    name: "Razorpay",
    type: "India billing",
    body: "INR subscription authorization, signed webhook ingestion, and plan upgrades for India-first exporters and processors.",
  },
  {
    name: "PayPal",
    type: "Global billing",
    body: "PayPal subscription approval, webhook signature verification, and recurring billing status persistence for global customers.",
  },
  {
    name: "OpenAI",
    type: "AI extraction",
    body: "Structured document extraction, streaming validation notes, embeddings, and semantic retrieval over workspace evidence.",
  },
  {
    name: "Groq",
    type: "AI failover",
    body: "Low-latency extraction, streaming validation, and reranking fallback for production AI continuity.",
  },
  {
    name: "S3 / R2",
    type: "Evidence storage",
    body: "Private evidence uploads through signed URLs, workspace-scoped storage keys, and versioned document records.",
  },
  {
    name: "PostHog",
    type: "Analytics",
    body: "Server-side lifecycle, conversion, and product events for acquisition and retention analysis.",
  },
  {
    name: "Sentry",
    type: "Observability",
    body: "Error ingestion and release monitoring for web, worker, and API runtime failures.",
  },
  {
    name: "Webhooks",
    type: "Enterprise API",
    body: "Signed outbound events with retry backoff, row claiming, and dead-letter recovery.",
  },
];

export const customerSegments = [
  "Agri-food exporters",
  "Commodity processors",
  "Global ingredient buyers",
  "Retail supplier-responsibility teams",
  "ESG and Scope 3 operators",
  "Audit and assurance partners",
];

export const resourceLibrary: Array<[string, string, string[]]> = [
  [
    "EUDR evidence checklist",
    "Supplier identity, geolocation, legality, deforestation-risk, due diligence statement readiness, and buyer export requirements.",
    ["Supplier IDs", "Plot coordinates", "Legality declarations", "Reviewer status", "Export record"],
  ],
  [
    "Scope 3 supplier data guide",
    "A procurement-safe workflow for requesting, validating, and updating supplier-specific emissions evidence.",
    ["Request cadence", "Confidence score", "Missing fields", "Emissions factor", "Refresh owner"],
  ],
  [
    "AI extraction control sheet",
    "Prompt versions, reviewer queues, confidence thresholds, retry rules, and audit logging requirements.",
    ["Prompt version", "Model route", "Output schema", "Human review", "Cost cap"],
  ],
  [
    "Webhook verification guide",
    "HMAC signatures, timestamps, replay checks, retries, and dead-letter monitoring for enterprise integrations.",
    ["Signature", "Timestamp", "Retry state", "Dead-letter", "Replay guard"],
  ],
];

export function searchPublicContent(query: string) {
  const normalized = query.trim().toLowerCase();
  const items = [
    ...articles.map((item) => ({ href: `/blog#${item.slug}`, title: item.title, body: item.summary, type: item.category })),
    ...caseStudies.map((item) => ({ href: "/case-studies", title: item.title, body: item.summary, type: item.industry })),
    ...integrations.map((item) => ({ href: "/integrations", title: item.name, body: item.body, type: item.type })),
    ...resourceLibrary.map(([title, body]) => ({ href: "/resources", title, body, type: "Resource" })),
    ...solutions.map((item) => ({
      href: `/solutions/${item.slug}`,
      title: item.title,
      body: item.description,
      type: item.eyebrow,
    })),
  ];

  if (!normalized) return items;
  return items.filter((item) => `${item.title} ${item.body} ${item.type}`.toLowerCase().includes(normalized));
}
