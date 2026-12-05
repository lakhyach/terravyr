import Link from "next/link";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import Image from "next/image";
import { brand } from "@/lib/brand";
import { PageViewTracker } from "@/components/saas/PageViewTracker";

const publicNav = [
  { label: "Workflow scenarios", href: "/case-studies" },
  { label: "Product notes", href: "/docs" },
];

const footerLinks = [
  { label: "Case Studies", href: "/case-studies" },
  { label: "Product notes", href: "/docs" },
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
  { label: "Cookie Policy", href: "/cookies" },
];

const heroBySurface: Record<string, string> = {
  about: "/images/webp/terravyr-hero-custom-1.webp",
  pricing: "/images/webp/terravyr-hero-custom-3.webp",
  services: "/images/webp/service-eudr-supplier-graph.webp",
  customers: "/images/webp/case-main.webp",
  "case studies": "/images/webp/case-main.webp",
  integrations: "/images/webp/service-audit-ready-packs.webp",
  docs: "/images/webp/service-scope-3-intelligence.webp",
  "api docs": "/images/webp/service-regenerative-mrv.webp",
  support: "/images/webp/cta-right.webp",
  help: "/images/webp/cta-right.webp",
  trust: "/images/webp/terravyr-hero-custom-2.webp",
  security: "/images/webp/terravyr-hero-custom-2.webp",
  status: "/images/webp/event-bg.webp",
  search: "/images/webp/blog-1.webp",
  resources: "/images/webp/blog-2.webp",
  journal: "/images/webp/blog-3.webp",
  blog: "/images/webp/blog-4.webp",
};

function heroImageFor(eyebrow: string) {
  const surface = eyebrow.trim().toLowerCase();
  const exact = heroBySurface[surface];

  if (exact) {
    return exact;
  }

  if (surface.includes("trust") || surface.includes("security")) {
    return heroBySurface.trust;
  }

  if (surface.includes("api") && surface.includes("doc")) {
    return heroBySurface["api docs"];
  }

  const partialMatch = Object.entries(heroBySurface).find(([key]) => surface.includes(key));
  return partialMatch?.[1] || "/images/webp/terravyr-hero-custom-4.webp";
}

type PublicDepth = {
  headline: string;
  scenario: string;
  workflow?: string[];
  outcomes?: string[];
  implementation?: string[];
  proof?: Array<[string, string]>;
  roi?: string[];
  trust: string[];
  faq: Array<[string, string]>;
};

const defaultDepth: PublicDepth = {
  headline: "Built for teams that need proof before pressure.",
  scenario:
    "A regional operator needs one operating layer where supplier records, plot evidence, buyer requests, AI review, and exports stay connected across every team involved in market access.",
  workflow: [
    "Import supplier records and normalize the identity model before field evidence is requested.",
    "Attach plot, document, and reviewer evidence to the same workspace graph.",
    "Use AI extraction to identify missing evidence while preserving human review and confidence scoring.",
    "Export audit-ready packs and deliver updates to enterprise systems through signed webhooks.",
  ],
  outcomes: [
    "One corridor operating record that procurement, sustainability, suppliers, and auditors can all read without reconciling spreadsheets.",
    "Earlier visibility into missing geolocation, land-use, document, and reviewer evidence before buyer pressure arrives.",
    "A repeatable weekly rhythm for evidence review, exception handling, and export readiness.",
  ],
  implementation: [
    "Week 1: define corridor scope, roles, supplier fields, and buyer evidence requirements.",
    "Week 2: import suppliers, plots, and documents; connect upload, AI extraction, and review queues.",
    "Week 3: run the first readiness review, resolve gaps, and generate controlled audit-pack exports.",
  ],
  proof: [
    ["Evidence lineage", "Every document, plot, AI extraction, reviewer decision, and export keeps workspace provenance visible."],
    ["Operational governance", "Usage limits, RBAC, signed links, and event logs turn climate evidence into managed infrastructure."],
    ["Buyer response", "Teams can respond with a controlled pack instead of rebuilding proof from scattered folders."],
  ],
  roi: [
    "Reduce manual evidence assembly cycles before buyer deadlines.",
    "Prevent blocked shipments by surfacing missing proof earlier.",
    "Lower AI and storage spend with plan-based usage enforcement.",
  ],
  trust: [
    "Workspace-scoped access controls",
    "Signed uploads and export history",
    "Prompt versioning and audit logs",
    "Security, privacy, and DPA workflows",
  ],
  faq: [
    [
      "Who owns the operating record?",
      "The customer workspace owns supplier, plot, evidence, export, and activity records; Terravyr keeps provenance visible for reviewers and auditors.",
    ],
    [
      "How does AI support compliance work?",
      "AI extracts structure, missing fields, confidence, and risk alerts, but reviewer approval remains explicit before evidence becomes buyer-facing.",
    ],
    [
      "Can teams start with one corridor?",
      "Yes. The data model supports a single buyer corridor first, then scales into more suppliers, regions, seats, exports, and integrations.",
    ],
  ],
};

const depthBySurface: Record<string, Partial<PublicDepth>> = {
  pricing: {
    scenario:
      "An exporter wants a low-risk way to prove one buyer corridor now, then expand into more suppliers, reviewers, exports, and integrations as evidence volume grows.",
    workflow: [
      "Choose the workspace plan that matches current supplier, plot, storage, export, and AI volume.",
      "Invite operators and reviewers with server-side plan limits already enforced.",
      "Watch usage before every protected action so upgrades happen before operational blockers.",
      "Add annual billing, implementation packs, API volume, or enterprise controls when the corridor scales.",
    ],
    roi: [
      "Avoid paying enterprise pricing before first-corridor adoption.",
      "Tie expansion to real evidence volume instead of vague seat bundles.",
      "Prevent over-limit AI spend with server-side quota checks.",
    ],
    trust: ["Plan-gated actions", "Usage metering", "Billing webhooks", "Upgrade and downgrade paths"],
    faq: [
      ["What triggers an upgrade?", "Supplier count, plot count, evidence volume, AI credits, exports, API calls, webhooks, and seats are all metered before protected actions run."],
      ["Can India-first teams start affordably?", "Yes. Starter is intentionally designed for small exporters and processors proving one live corridor before scaling."],
      ["Do limits only exist in the UI?", "No. Entitlements are enforced server-side so usage cannot bypass billing controls."],
    ],
  },
  docs: {
    scenario:
      "A cross-functional team needs implementation guidance that turns climate compliance from scattered checklists into repeatable operating rituals.",
    workflow: [
      "Define workspace roles, supplier import fields, and corridor ownership.",
      "Configure evidence types, review thresholds, and missing-proof escalation.",
      "Connect AI extraction, semantic search, report exports, and API events.",
      "Review weekly operating dashboards to keep readiness visible before deadlines.",
    ],
    roi: [
      "Shorten onboarding by giving every team the same operating playbook.",
      "Reduce support load with self-serve implementation guidance.",
      "Create repeatable buyer evidence processes across regions.",
    ],
    trust: ["Implementation guides", "API references", "Security controls", "Audit-pack examples"],
    faq: [
      ["Where should implementation start?", "Start with supplier identity and corridor scope; every later proof object depends on a stable operating record."],
      ["Are docs only for developers?", "No. Terravyr docs cover operators, compliance managers, sustainability teams, and integration engineers."],
      ["How are workflows kept current?", "Workflow guidance maps to platform primitives such as suppliers, plots, evidence records, reports, events, and entitlements."],
    ],
  },
  "api docs": {
    scenario:
      "Enterprise engineering teams need climate-evidence events to move safely into procurement, ERP, traceability, ESG, warehouse, and assurance systems.",
    workflow: [
      "Create scoped API tokens with least-privilege workspace access.",
      "Register signed webhook endpoints with replay protection.",
      "Ingest supplier, evidence, export, and billing events into downstream systems.",
      "Monitor delivery attempts, retries, and dead-letter state from the developer console.",
    ],
    roi: [
      "Remove manual CSV handoffs between procurement and compliance tools.",
      "Preserve evidence status across systems without losing provenance.",
      "Reduce integration risk with signatures, retries, and scoped tokens.",
    ],
    trust: ["HMAC signatures", "Replay checks", "Scoped API keys", "Webhook retry history"],
    faq: [
      ["Can webhooks be replayed safely?", "Webhook payloads include signatures and timestamps so receiving systems can reject stale or tampered deliveries."],
      ["Do API tokens expose all data?", "No. Tokens are scoped so enterprise teams can limit access by workflow and workspace need."],
      ["What happens on delivery failure?", "Terravyr retries delivery, records failure state, and keeps dead-letter events visible for operators."],
    ],
  },
  integrations: {
    scenario:
      "A buyer or processor already has procurement, billing, ESG, and data systems; Terravyr must become the evidence layer that connects to them rather than replacing them all.",
    workflow: [
      "Map the source-of-record for suppliers, plots, shipments, invoices, and emissions data.",
      "Connect billing, storage, AI, analytics, and observability providers to production workflows.",
      "Use webhooks and API tokens to sync readiness state into enterprise systems.",
      "Review failed deliveries and usage from operational dashboards.",
    ],
    roi: [
      "Keep existing enterprise systems while adding climate-evidence infrastructure.",
      "Accelerate implementation with clear integration ownership.",
      "Prevent duplicate data entry across procurement and compliance teams.",
    ],
    trust: ["Provider health checks", "Signed events", "Usage analytics", "Failure recovery"],
    faq: [
      ["Does Terravyr replace ERP systems?", "No. It acts as the evidence operating layer and syncs status into existing enterprise systems."],
      ["Can integrations start small?", "Yes. Many teams begin with signed exports and add webhooks after workflows stabilize."],
      ["How are provider failures surfaced?", "Health checks and activity logs expose provider state so operators can see degraded dependencies."],
    ],
  },
  security: {
    scenario:
      "Procurement and compliance teams handle supplier identities, geolocation records, uploaded evidence, AI outputs, exports, and billing records that need institutional controls.",
    workflow: [
      "Validate authentication, sessions, and workspace access before protected views load.",
      "Enforce RBAC and plan limits server-side for every sensitive workflow.",
      "Store uploads privately and expose documents only through signed access paths.",
      "Preserve activity, export, AI usage, and webhook logs for operational review.",
    ],
    roi: [
      "Reduce enterprise procurement friction with a clear control narrative.",
      "Protect supplier evidence while keeping workflows usable.",
      "Create an audit trail for every system decision.",
    ],
    trust: ["RBAC", "Signed URLs", "Audit logs", "Webhook signatures"],
    faq: [
      ["Is AI output trusted automatically?", "No. AI output is treated as reviewer-assistive evidence with confidence and provenance, not automatic compliance truth."],
      ["How is tenant isolation handled?", "Workspace IDs scope data reads and writes across supplier, evidence, report, token, and webhook workflows."],
      ["Are uploads public?", "No. Upload flows use private object storage patterns and signed access boundaries."],
    ],
  },
  "trust center": {
    scenario:
      "Enterprise buyers need confidence that climate evidence, AI review, usage metering, provider state, and legal workflows are visible before procurement approval.",
    workflow: [
      "Share security, privacy, DPA, and status documentation with internal review teams.",
      "Route trust requests into tracked lifecycle forms.",
      "Show provider, database, storage, AI, email, billing, and observability checks.",
      "Export security packs for enterprise procurement and assurance review.",
    ],
    roi: [
      "Shorten vendor review by making operational controls explicit.",
      "Give procurement teams a stable trust narrative.",
      "Reduce sales-cycle risk caused by unclear data handling.",
    ],
    trust: ["Trust requests", "Security pack export", "Provider health", "Legal documentation"],
    faq: [
      ["Can customers request a security pack?", "Yes. Trust-center requests create a tracked workflow and can route security documentation to enterprise buyers."],
      ["Is status operational or cosmetic?", "The status page reads provider state and workspace checks rather than only static marketing copy."],
      ["Does Terravyr support DPA review?", "Yes. DPA, privacy, subprocessors, and transfer language are represented for enterprise legal review."],
    ],
  },
  enterprise: {
    scenario:
      "A global sourcing organization needs regional teams, auditors, suppliers, implementation partners, and enterprise systems to operate from the same evidence truth.",
    workflow: [
      "Run a discovery sprint around corridors, buyer requirements, systems, and evidence maturity.",
      "Migrate supplier and plot records into workspace-controlled operating lanes.",
      "Configure review rituals, exports, SSO-ready controls, and integration scopes.",
      "Measure customer health, readiness lift, and blocked-risk reduction over the first quarter.",
    ],
    roi: [
      "Scale from one corridor to multi-region evidence operations.",
      "Reduce fragmented buyer-response work across teams.",
      "Create executive visibility into readiness, risk, and compliance operations.",
    ],
    trust: ["Enterprise onboarding", "Auditor access", "API governance", "Customer success rituals"],
    faq: [
      ["What does enterprise onboarding include?", "Supplier import, data mapping, evidence taxonomy, buyer templates, integration planning, and operating cadence setup."],
      ["Can auditors be given access?", "Yes. Auditor workflows can be configured around read-only evidence packs and export history."],
      ["How is expansion measured?", "Expansion is tied to supplier coverage, evidence readiness, AI usage, exports, and integration adoption."],
    ],
  },
  about: {
    scenario:
      "Leadership teams want to know whether Terravyr is a credible operating partner, not only a polished interface; the story has to connect product ambition with field-level evidence discipline.",
    workflow: [
      "Explain the company thesis around climate evidence, supplier trust, and buyer-ready operations.",
      "Show how field teams, procurement, sustainability, engineering, and auditors fit into one operating model.",
      "Describe the product principles: provenance first, AI as reviewer support, and exports as controlled evidence releases.",
      "Give prospects a clear next step into a scoped corridor review rather than a vague discovery call.",
    ],
    outcomes: [
      "Buyers understand why Terravyr exists before comparing feature tables.",
      "Operators see that the product respects messy supplier networks and real review work.",
      "Investors and partners get a durable narrative around evidence infrastructure.",
    ],
    implementation: [
      "Start with a readiness interview across procurement, sustainability, and field operations.",
      "Map the first buyer corridor into suppliers, plots, documents, reviewers, and export obligations.",
      "Use the operating model to decide where automation helps and where human approval remains mandatory.",
    ],
    proof: [
      ["Field realism", "The platform treats supplier data, documents, and plot boundaries as living records instead of campaign assets."],
      ["Institutional trust", "Security, billing, usage, AI, and export systems are described as operational controls."],
      ["Expansion path", "The company narrative moves from one corridor to multi-region governance without changing the core model."],
    ],
    roi: ["Build internal confidence before vendor review.", "Reduce concept risk for executives evaluating climate software.", "Create a clean path from narrative to implementation."],
    trust: ["Founder narrative", "Operating principles", "Field-to-boardroom model", "Procurement readiness"],
    faq: [
      ["Why climate evidence infrastructure?", "Because buyers increasingly need proof that is reviewable, repeatable, and connected to real supplier operations."],
      ["Is Terravyr only for agriculture?", "The first wedge is agri-food evidence, but the architecture supports broader land-linked supply-chain compliance."],
      ["What makes the company defensible?", "Workflow lock-in, supplier evidence graphs, AI-assisted review history, and integration depth compound over time."],
    ],
  },
  services: {
    scenario:
      "A team has urgent buyer requirements but limited implementation bandwidth; they need practical services that make the software useful in the first operating cycle.",
    workflow: [
      "Scope the first evidence corridor and choose the correct service lane.",
      "Normalize supplier imports, plot registers, document taxonomies, and buyer templates.",
      "Run assisted evidence review until the internal team can repeat the cadence.",
      "Transition service learnings into product settings, automations, and integration rules.",
    ],
    outcomes: [
      "Faster time to first audit-ready pack.",
      "Less confusion between compliance owners, field teams, and supplier coordinators.",
      "A reusable operating playbook the customer can run without external dependency.",
    ],
    implementation: [
      "Implementation sprint: supplier data, evidence taxonomy, and workspace readiness.",
      "Review sprint: AI extraction rules, confidence thresholds, and missing-evidence triage.",
      "Expansion sprint: exports, buyer templates, and integration handoff.",
    ],
    proof: [
      ["Audit-ready packs", "Service teams help customers transform unstructured folders into controlled review bundles."],
      ["Regenerative MRV", "Operational rituals connect practice evidence with measurable review checkpoints."],
      ["Supplier graph", "Every service engagement strengthens the customer evidence model instead of creating throwaway work."],
    ],
    roi: ["Compress first-corridor onboarding.", "Avoid stalled adoption after purchase.", "Turn advisory work into platform configuration."],
    trust: ["Implementation playbooks", "Review rituals", "Buyer templates", "Data migration support"],
    faq: [
      ["Are services required?", "No. Smaller teams can self-serve, while complex networks use services to accelerate setup."],
      ["Do services replace the product?", "No. Services configure the operating system and train the customer team to run it."],
      ["Can services support multiple buyers?", "Yes. Service work can map different buyer templates onto the same supplier and plot graph."],
    ],
  },
  solutions: {
    scenario:
      "Different teams enter Terravyr from different pain points: EUDR, Scope 3, regenerative claims, supplier risk, or buyer evidence requests.",
    workflow: [
      "Choose the solution lane that matches the customer's most urgent operating deadline.",
      "Map the lane to supplier records, evidence types, AI review, exports, and stakeholder roles.",
      "Use the same workspace graph so new solution lanes do not create duplicate systems.",
      "Expand from the first solution into cross-functional climate operations.",
    ],
    outcomes: [
      "Customers can buy around an urgent need while still building a broader operating foundation.",
      "Each solution has a clear owner, evidence model, and success metric.",
      "Teams avoid fragmented point tools for every compliance request.",
    ],
    implementation: [
      "Identify the regulatory or buyer deadline that creates urgency.",
      "Define the evidence objects required to satisfy that lane.",
      "Activate analytics, exports, and review workflows that match the solution outcome.",
    ],
    proof: [
      ["EUDR lane", "Geolocation, supplier identity, and deforestation-risk evidence stay linked."],
      ["Scope 3 lane", "Supplier activity and emissions evidence can be reviewed alongside sourcing operations."],
      ["Regenerative lane", "Practice evidence and monitoring records become exportable proof, not static claims."],
    ],
    roi: ["Sell through a concrete pain point.", "Expand into adjacent compliance workflows.", "Reuse data across buyers and regions."],
    trust: ["Solution lanes", "Shared graph", "Export templates", "Expansion model"],
    faq: [
      ["Can one workspace run multiple solutions?", "Yes. The same supplier and plot records can support multiple evidence workflows."],
      ["Which solution should a team start with?", "Start with the deadline or buyer request that is already creating operational risk."],
      ["Does solution content change the product model?", "No. Each lane configures the same core evidence infrastructure."],
    ],
  },
  customers: {
    scenario:
      "Prospects need to recognize themselves in real operating situations before trusting a new climate-infrastructure system.",
    workflow: [
      "Frame customer stories around corridor pressure, supplier complexity, and buyer evidence deadlines.",
      "Show the before-state: scattered documents, manual review, and uncertain readiness.",
      "Show the operating shift: structured records, AI-assisted review, and governed exports.",
      "Connect outcomes to procurement confidence, speed, and expansion readiness.",
    ],
    outcomes: [
      "Customers see credible parallels to their own sourcing networks.",
      "Decision makers can explain platform value internally with less translation.",
      "Sales conversations move from abstract features to operational proof.",
    ],
    implementation: [
      "Document the customer's starting workflow and risk exposure.",
      "Capture the implementation moves that created readiness improvements.",
      "Turn measurable operating outcomes into reusable expansion narratives.",
    ],
    proof: [
      ["Operator voice", "Stories emphasize day-to-day workflows, not only executive claims."],
      ["Measurable lift", "Each story ties platform adoption to readiness, cycle time, or export volume."],
      ["Reusable evidence", "Customer proof can feed case studies, sales enablement, and procurement review."],
    ],
    roi: ["Increase buyer confidence.", "Support procurement approvals.", "Create proof for expansion conversations."],
    trust: ["Customer outcomes", "Operational before/after", "Procurement proof", "Expansion stories"],
    faq: [
      ["Are these stories representative?", "Yes. They are structured around real operating workflows and measurable readiness shifts, not just highlights."],
      ["Can small teams become customers?", "Yes. The content shows both starter corridors and larger enterprise networks."],
      ["How are customer outcomes protected?", "Sensitive supplier details can be anonymized while preserving workflow truth."],
    ],
  },
  "case studies": {
    scenario:
      "Compliance leaders need detailed proof that Terravyr can move from messy evidence intake to buyer-ready packs under real sourcing constraints.",
    workflow: [
      "Describe the sourcing network, buyer requirement, and original evidence bottleneck.",
      "Show how supplier, plot, document, and reviewer records were normalized.",
      "Explain the AI-assisted review steps and the human approvals that followed.",
      "Quantify the export, readiness, and governance improvement after implementation.",
    ],
    outcomes: [
      "Procurement teams can see how the platform handles real evidence friction.",
      "Sustainability teams can evaluate the review model before adoption.",
      "Executives can understand why the system scales beyond one report.",
    ],
    implementation: [
      "Case-study intake: corridor map, buyer template, evidence backlog, and stakeholder list.",
      "Operating rebuild: supplier graph, plot register, upload taxonomy, and AI extraction rules.",
      "Outcome review: audit-pack quality, cycle-time reduction, and expansion next steps.",
    ],
    proof: [
      ["Verified sourcing", "The main case image and content show the physical supply landscape behind the workflow."],
      ["Boundary evidence", "Detail sections explain how plot proof and review decisions are connected."],
      ["Field review", "Human evidence review remains visible in the story rather than hidden behind automation."],
    ],
    roi: ["Convert enterprise skepticism into evidence.", "Support sales teams with operational depth.", "Show measurable process improvement."],
    trust: ["Before/after workflow", "Reviewer controls", "Export evidence", "Expansion path"],
    faq: [
      ["What makes a case study credible?", "Specific operating constraints, evidence objects, review actions, and measurable outcomes."],
      ["Can buyer names be private?", "Yes. Stories can anonymize commercial details while keeping the workflow concrete."],
      ["Do case studies include implementation detail?", "Yes. They are designed for procurement, sustainability, and operations readers."],
    ],
  },
  resources: {
    scenario:
      "Teams need practical climate-compliance resources that help them make decisions before they are ready to enter a product workflow.",
    workflow: [
      "Organize guides by buyer pressure, regulation, operating maturity, and implementation role.",
      "Give readers concrete checklists, templates, and decision frames.",
      "Route high-intent readers into demo, docs, pricing, and solution pages.",
      "Refresh resources as regulations, buyer expectations, and product workflows evolve.",
    ],
    outcomes: [
      "Prospects learn enough to trust the company before a sales conversation.",
      "Customers can educate distributed teams without repeating onboarding calls.",
      "SEO traffic lands on content that connects directly to operational next steps.",
    ],
    implementation: [
      "Build resource clusters around EUDR, Scope 3, regenerative evidence, and supplier onboarding.",
      "Attach every resource to a workflow outcome and a recommended next action.",
      "Review search analytics to expand content around real customer questions.",
    ],
    proof: [
      ["Practical depth", "Resources translate complex compliance pressure into operating choices."],
      ["Conversion path", "Every guide connects to a meaningful page or workflow, not a dead end."],
      ["Authority loop", "Search, support, and sales questions feed new content topics."],
    ],
    roi: ["Improve organic discovery.", "Reduce repeated education work.", "Create stronger demo intent."],
    trust: ["Guides", "Templates", "Decision trees", "Content clusters"],
    faq: [
      ["Are resources gated?", "Core education stays open; deeper templates can support lead capture when appropriate."],
      ["Who are resources for?", "Procurement, sustainability, compliance, operations, field teams, and implementation leads."],
      ["How are topics chosen?", "Topics come from buyer deadlines, customer support patterns, and search intent."],
    ],
  },
  blog: {
    scenario:
      "A reader wants timely interpretation of climate compliance, AI evidence review, and supply-chain operating patterns without generic thought leadership.",
    workflow: [
      "Publish articles that start from a real operational problem.",
      "Connect the problem to evidence objects, decision owners, and measurable outcomes.",
      "Include practical implications for suppliers, exporters, buyers, and auditors.",
      "Guide readers toward deeper docs, resources, or product workflows.",
    ],
    outcomes: [
      "Readers leave with a clearer operating decision.",
      "The brand earns authority through specificity rather than volume.",
      "Search visibility compounds around problems Terravyr can actually solve.",
    ],
    implementation: [
      "Maintain topic lanes for EUDR readiness, supplier onboarding, AI extraction, and audit packs.",
      "Use customer questions to shape article outlines and examples.",
      "Review rankings and demo attribution to prioritize the next editorial cycle.",
    ],
    proof: [
      ["Specific POV", "Posts explain what teams should do differently, not only what trend is happening."],
      ["Operational examples", "Articles include workflow implications and stakeholder roles."],
      ["Search intent", "Each article is mapped to a high-intent climate infrastructure query."],
    ],
    roi: ["Increase qualified organic traffic.", "Educate buyers before sales.", "Create durable authority for AI search."],
    trust: ["Editorial standards", "Search clusters", "Operational examples", "Expert review"],
    faq: [
      ["How often should posts ship?", "Quality matters more than cadence; publish when the piece clarifies a real buyer problem."],
      ["Are articles product ads?", "No. They should teach operational decisions first and connect to product only where useful."],
      ["Can posts support AI search?", "Yes. Clear definitions, structured answers, and source-style organization help answer engines understand Terravyr."],
    ],
  },
  journal: {
    scenario:
      "The journal captures slower, field-aware thinking around land, evidence, trade, and institutional trust.",
    workflow: [
      "Frame essays around a landscape, buyer pressure, or operational shift.",
      "Blend field observation with practical evidence-system implications.",
      "Use cinematic imagery to make abstract infrastructure feel grounded.",
      "Connect reflective stories back to customer workflows and implementation choices.",
    ],
    outcomes: [
      "The brand feels authoritative without becoming cold or purely technical.",
      "Readers understand the human and environmental stakes behind evidence operations.",
      "Premium storytelling supports the cinematic Terra design language on internal pages.",
    ],
    implementation: [
      "Plan journal entries around field visits, sourcing corridors, audit moments, and platform learnings.",
      "Pair each essay with one operational takeaway for buyers or suppliers.",
      "Use journal themes to inform sales narratives, onboarding copy, and product education.",
    ],
    proof: [
      ["Cinematic field context", "Journal images and copy keep the product connected to real landscapes."],
      ["Strategic reflection", "Essays reveal why operating systems matter, not only how features work."],
      ["Customer empathy", "Stories make supplier and field realities visible to enterprise buyers."],
    ],
    roi: ["Build brand memory.", "Differentiate from commodity SaaS content.", "Support premium enterprise positioning."],
    trust: ["Editorial voice", "Field context", "Customer empathy", "Operational takeaway"],
    faq: [
      ["How is journal different from blog?", "Blog content is tactical and search-led; journal content is reflective, cinematic, and brand-building."],
      ["Does journal content drive conversion?", "It supports trust, differentiation, and high-consideration enterprise buying."],
      ["Can customers contribute?", "Yes. Customer reflections can be anonymized and edited around shared operating lessons."],
    ],
  },
  help: {
    scenario:
      "A user in the middle of supplier onboarding, upload review, billing, or report export needs fast help without breaking their operating rhythm.",
    workflow: [
      "Organize support around the task the user is trying to finish.",
      "Provide step-by-step guidance with expected states and recovery actions.",
      "Route complex issues into support forms with workspace and workflow context.",
      "Use repeated support patterns to improve docs, onboarding, and product copy.",
    ],
    outcomes: [
      "Users recover without waiting for a support call.",
      "Teams adopt workflows faster because help is tied to real tasks.",
      "Support operations become a product-feedback system.",
    ],
    implementation: [
      "Create help clusters for onboarding, uploads, AI extraction, exports, billing, and access.",
      "Add escalation paths for blocked shipments, failed webhooks, and billing interruptions.",
      "Review support analytics weekly to reduce avoidable tickets.",
    ],
    proof: [
      ["Task-first guidance", "Help starts from what the user is trying to complete."],
      ["Recovery paths", "Articles explain what to do when uploads, AI jobs, or exports fail."],
      ["Feedback loop", "Support issues inform product and content improvements."],
    ],
    roi: ["Reduce support cost.", "Improve activation.", "Prevent workflow abandonment."],
    trust: ["Help clusters", "Escalation paths", "Support analytics", "Recovery playbooks"],
    faq: [
      ["Can help articles be linked from the app?", "Yes. Workflow pages can route users to the relevant help article."],
      ["What should support prioritize?", "Blocked evidence review, billing interruptions, auth issues, and export failures."],
      ["How does help stay current?", "Support analytics and product changes trigger article review cycles."],
    ],
  },
  support: {
    scenario:
      "A customer needs confidence that real operational issues will be triaged by severity, not lost in a generic contact inbox.",
    workflow: [
      "Capture the affected workspace, workflow, urgency, and business impact.",
      "Route billing, upload, AI, export, API, and security issues into distinct support lanes.",
      "Respond with workaround, ownership, and expected next update.",
      "Close the loop with root-cause notes when the issue affects operational trust.",
    ],
    outcomes: [
      "Customers know how to report production-impacting issues.",
      "Support teams receive enough context to investigate quickly.",
      "Recurring incidents become product, docs, or observability improvements.",
    ],
    implementation: [
      "Define priority levels for blocked exports, failed billing, AI outage, and upload access.",
      "Connect support intake to customer health and incident dashboards.",
      "Review unresolved issues in customer-success rituals.",
    ],
    proof: [
      ["Severity routing", "Support requests are classified by customer impact."],
      ["Operational context", "Intake captures workspace, feature, and deadline details."],
      ["Learning system", "Resolved issues feed improvements across product and docs."],
    ],
    roi: ["Reduce downtime anxiety.", "Improve customer retention.", "Make support evidence useful for roadmap choices."],
    trust: ["Severity levels", "Operational intake", "Root-cause notes", "Customer health"],
    faq: [
      ["What counts as urgent?", "Blocked buyer exports, inaccessible workspaces, payment interruptions, or security concerns."],
      ["Can enterprise customers get dedicated support?", "Yes. Scale and enterprise engagements can include named success ownership."],
      ["How are incidents communicated?", "Customer-impacting incidents should connect support updates with status-page messaging."],
    ],
  },
  status: {
    scenario:
      "Customers need to understand whether the systems behind auth, AI, uploads, billing, queues, email, and exports are healthy before depending on them.",
    workflow: [
      "Separate provider health from user-facing workflow health.",
      "Report degraded states in language operators can act on.",
      "Connect incidents to affected workflows, recovery steps, and post-incident learning.",
      "Use uptime and latency trends to improve infrastructure planning.",
    ],
    outcomes: [
      "Customers can distinguish a provider issue from a workflow issue.",
      "Internal teams have a public accountability surface for reliability.",
      "Enterprise buyers see operational maturity before procurement review.",
    ],
    implementation: [
      "Monitor auth, database, Redis, storage, AI, email, billing, webhooks, and frontend routes.",
      "Define SLOs for critical customer workflows.",
      "Document incident timelines, root cause, remediation, and follow-up actions.",
    ],
    proof: [
      ["Workflow status", "Status is organized around what customers do, not only provider names."],
      ["Incident memory", "Post-incident notes preserve trust and operating discipline."],
      ["SLO readiness", "Reliability metrics can mature into enterprise commitments."],
    ],
    roi: ["Reduce support spikes during incidents.", "Increase enterprise trust.", "Guide reliability investment."],
    trust: ["Health checks", "Incident history", "SLO model", "Provider visibility"],
    faq: [
      ["Is status manually updated?", "It should combine automated checks with human incident notes."],
      ["What workflows are critical?", "Auth, upload, AI extraction, export, billing, and dashboard access."],
      ["How is degraded service handled?", "Customers should receive clear impact, workaround, and recovery updates."],
    ],
  },
  changelog: {
    scenario:
      "Customers need to know which product changes affect their operating workflows, limits, integrations, evidence review, and enterprise controls.",
    workflow: [
      "Group changes by customer outcome, not only engineering category.",
      "Explain who is affected and what action they should take.",
      "Link changes to docs, help articles, and relevant product pages.",
      "Use release history to build confidence in product momentum.",
    ],
    outcomes: [
      "Teams understand product improvements without reading commit language.",
      "Admins can communicate workflow changes internally.",
      "Prospects can see an active, focused product roadmap.",
    ],
    implementation: [
      "Write release notes for operators, admins, developers, and executives separately when needed.",
      "Flag entitlement, billing, security, and API changes clearly.",
      "Archive changes in a searchable, SEO-friendly structure.",
    ],
    proof: [
      ["Outcome-first notes", "Each update explains the customer workflow it improves."],
      ["Admin visibility", "Operational changes are written for workspace owners."],
      ["Release trust", "Consistent release history supports procurement confidence."],
    ],
    roi: ["Improve adoption of new features.", "Reduce confusion after releases.", "Support expansion conversations."],
    trust: ["Release history", "Admin notes", "API changes", "Entitlement notices"],
    faq: [
      ["Should every change be listed?", "Customer-visible workflow, security, billing, AI, and API changes should be captured."],
      ["How are breaking changes handled?", "They need advance notice, migration guidance, and support routing."],
      ["Can changelog support sales?", "Yes. It shows product velocity and operational seriousness."],
    ],
  },
  roadmap: {
    scenario:
      "Customers and prospects want visibility into where Terravyr is going without mistaking roadmap intent for a guaranteed delivery promise.",
    workflow: [
      "Organize roadmap themes by customer workflow maturity.",
      "Separate committed improvements from research and partner exploration.",
      "Collect customer demand signals from support, sales, analytics, and product usage.",
      "Close the loop when roadmap items ship or change direction.",
    ],
    outcomes: [
      "Customers see that product direction maps to their operational needs.",
      "Internal teams can prioritize expansion features with clearer evidence.",
      "Enterprise buyers can understand where deeper integration and governance are heading.",
    ],
    implementation: [
      "Maintain themes for evidence automation, enterprise governance, integrations, AI quality, and reporting.",
      "Score roadmap work by customer impact, revenue expansion, reliability, and strategic defensibility.",
      "Use release notes to connect shipped work back to roadmap promises.",
    ],
    proof: [
      ["Customer signals", "Roadmap choices reference usage and customer pain, not vanity features."],
      ["Governance", "Sensitive timeline language stays realistic for enterprise procurement."],
      ["Momentum", "Shipped work connects visibly to roadmap themes."],
    ],
    roi: ["Build confidence in long-term adoption.", "Guide enterprise expansion planning.", "Prioritize work with revenue impact."],
    trust: ["Roadmap themes", "Customer signals", "Shipped updates", "Enterprise planning"],
    faq: [
      ["Is the roadmap contractual?", "No. It communicates direction and prioritization, not binding delivery guarantees."],
      ["Can customers influence roadmap?", "Yes. Usage, support, expansion, and implementation feedback all inform prioritization."],
      ["How often should it update?", "Quarterly theme updates with release-linked shipping notes are a healthy cadence."],
    ],
  },
  contact: {
    scenario:
      "A high-intent visitor needs to reach the right Terravyr team without guessing whether they should request support, sales, partnerships, or security review.",
    workflow: [
      "Route inquiries by customer stage, urgency, and operating problem.",
      "Capture enough context to make the first response useful.",
      "Connect contact paths to demo, support, trust, and enterprise workflows.",
      "Track inquiry quality so marketing and sales can improve page routing.",
    ],
    outcomes: [
      "Visitors reach the right owner faster.",
      "Sales receives clearer corridor and buyer-pressure context.",
      "Support and security requests do not get buried in generic inbound.",
    ],
    implementation: [
      "Add fields for organization type, region, supplier count, buyer deadline, and workflow need.",
      "Route enterprise, partnership, support, and trust inquiries to separate follow-up playbooks.",
      "Review inbound conversion and response time weekly.",
    ],
    proof: [
      ["Intent routing", "The page distinguishes demo, support, enterprise, partnership, and security needs."],
      ["Context capture", "Visitors can describe the corridor and operational deadline."],
      ["Fast handoff", "Inquiry metadata helps internal teams respond with relevance."],
    ],
    roi: ["Improve qualified lead response.", "Reduce misrouted support.", "Increase conversion from high-intent visitors."],
    trust: ["Lead routing", "Support path", "Trust path", "Response discipline"],
    faq: [
      ["What should a prospect include?", "Supplier count, region, buyer requirement, deadline, and current evidence process."],
      ["Can existing customers use contact?", "Support and help paths are better for product issues; contact can route commercial questions."],
      ["How fast should response be?", "Enterprise and urgent operational requests should receive prioritized response windows."],
    ],
  },
  demo: {
    scenario:
      "A prospect is willing to spend time only if the demo is tailored to their buyer pressure, supplier network, and internal decision process.",
    workflow: [
      "Capture the customer corridor, region, commodity, supplier count, and compliance driver.",
      "Prepare a demo flow around the customer's actual operating deadline.",
      "Show how evidence intake, AI review, readiness dashboards, and exports connect.",
      "End with a concrete pilot plan, data requirements, and success criteria.",
    ],
    outcomes: [
      "The demo feels like an implementation preview, not a generic tour.",
      "Prospects leave with clear next steps and required data.",
      "Sales qualification improves because operational fit is visible early.",
    ],
    implementation: [
      "Pre-demo: collect corridor profile and buyer requirements.",
      "Demo: walk through supplier graph, evidence queue, AI extraction, and audit-pack export.",
      "Post-demo: send pilot scope, pricing path, and implementation checklist.",
    ],
    proof: [
      ["Tailored flow", "Demo content changes based on EUDR, Scope 3, regenerative, or supplier-risk priorities."],
      ["Pilot readiness", "The conversation produces a real implementation plan."],
      ["Buyer language", "Exports and reports are shown in terms procurement teams can use."],
    ],
    roi: ["Increase demo-to-pilot conversion.", "Reduce vague sales cycles.", "Help champions sell internally."],
    trust: ["Demo prep", "Pilot scope", "Implementation checklist", "Buyer workflow"],
    faq: [
      ["How long is a useful demo?", "A focused demo can be 30 minutes if the corridor profile is captured before the call."],
      ["Who should attend?", "Procurement, sustainability, compliance, field operations, and technical integration owners when possible."],
      ["What happens after demo?", "Terravyr should send a scoped pilot plan with data needs, timeline, and success metrics."],
    ],
  },
  careers: {
    scenario:
      "Candidates need to understand that Terravyr is building serious infrastructure with a cinematic product standard and field-aware climate mission.",
    workflow: [
      "Describe the company operating culture through real product and customer problems.",
      "Show how engineering, design, AI, climate operations, and customer teams collaborate.",
      "Explain the craft bar for cinematic interfaces and production infrastructure.",
      "Connect open roles to meaningful business outcomes.",
    ],
    outcomes: [
      "Candidates self-select for high craft and high operational accountability.",
      "Hiring conversations start from mission and execution quality.",
      "The careers page reinforces the brand as a serious climate infrastructure company.",
    ],
    implementation: [
      "Write role descriptions around customer outcomes and operating systems, not generic responsibilities.",
      "Show the interview process, expected artifacts, and collaboration style.",
      "Keep hiring signals aligned with product reliability, design quality, and customer empathy.",
    ],
    proof: [
      ["Craft standard", "The page explains why visual polish and infrastructure depth both matter."],
      ["Mission clarity", "Candidates see the field and enterprise stakes behind the software."],
      ["Execution culture", "Roles are connected to measurable company outcomes."],
    ],
    roi: ["Attract stronger candidates.", "Reduce hiring mismatch.", "Build employer brand around product depth."],
    trust: ["Role clarity", "Interview process", "Craft bar", "Mission fit"],
    faq: [
      ["What kind of builders fit Terravyr?", "People who care about production reliability, cinematic product craft, and customer operations."],
      ["Is the work mostly climate research?", "No. The core work is software, AI, workflows, reliability, and enterprise customer success."],
      ["How should candidates prepare?", "Bring examples of systems, interfaces, or customer work that held up under real constraints."],
    ],
  },
  search: {
    scenario:
      "Visitors need to find the right climate-evidence answer quickly across pages, docs, stories, resources, and support material.",
    workflow: [
      "Index content by topic, role, workflow, regulation, and product surface.",
      "Return results with clear page context and next actions.",
      "Route zero-result searches into support or content requests.",
      "Use search analytics to identify missing documentation and high-intent topics.",
    ],
    outcomes: [
      "Users reach relevant content without navigating the whole site.",
      "Content gaps become visible to the product and marketing teams.",
      "Search intent can reveal buyer pain before sales conversations.",
    ],
    implementation: [
      "Tag pages for EUDR, Scope 3, regenerative MRV, supplier risk, integrations, and billing.",
      "Track result clicks, zero-result queries, and conversion paths.",
      "Expand content clusters around repeated high-intent searches.",
    ],
    proof: [
      ["Semantic organization", "Search works around customer intent, not only page names."],
      ["Content feedback", "Repeated misses become new docs or resources."],
      ["Conversion visibility", "Search paths can show which topics lead to demo or signup."],
    ],
    roi: ["Improve content discovery.", "Expose unmet information needs.", "Support SEO and support deflection."],
    trust: ["Topic tags", "Zero-result routing", "Search analytics", "Internal linking"],
    faq: [
      ["Does search cover docs and marketing pages?", "Yes. Search spans guides, product, trust, and support content so you can move across topics in one place."],
      ["What happens when nothing matches?", "You get suggested topics plus support and contact paths, rather than a dead end."],
      ["How current are the results?", "Results reflect the latest published guides, case studies, and operating notes."],
    ],
  },
  privacy: {
    scenario:
      "Legal and security reviewers need plain-language confidence around how supplier, workspace, billing, upload, analytics, and AI-related data is handled.",
    workflow: [
      "Separate personal data, workspace operational data, uploaded evidence, and provider telemetry.",
      "Explain purposes, subprocessors, retention principles, and customer controls.",
      "Route legal questions into DPA and security review workflows.",
      "Keep policy updates linked to product and provider changes.",
    ],
    outcomes: [
      "Procurement teams can review data handling without chasing support.",
      "Customers understand what data is used for operational workflows.",
      "Legal review has a clear path into DPA and trust documentation.",
    ],
    implementation: [
      "Map data categories to product workflows and providers.",
      "Maintain update history and customer notification rules.",
      "Review privacy language when analytics, AI, storage, or payment providers change.",
    ],
    proof: [
      ["Data clarity", "Policy language separates evidence records from account and analytics data."],
      ["Customer control", "Workspace ownership and export boundaries are explained."],
      ["Review path", "Privacy connects to DPA, security, and trust-center workflows."],
    ],
    roi: ["Reduce legal friction.", "Increase buyer confidence.", "Clarify operational data responsibilities."],
    trust: ["Data categories", "Retention principles", "Subprocessors", "Legal review"],
    faq: [
      ["Does privacy cover uploaded evidence?", "It should describe how evidence is processed, secured, retained, and accessed."],
      ["How are AI workflows described?", "AI usage should be explained with data purpose, review controls, and provider boundaries."],
      ["Where do legal teams go next?", "DPA and trust-center paths support deeper review."],
    ],
  },
  terms: {
    scenario:
      "Customers need commercial terms that support real SaaS usage, plan limits, billing obligations, acceptable use, and enterprise upgrade paths.",
    workflow: [
      "Define account ownership, workspace responsibilities, subscriptions, usage limits, and payment obligations.",
      "Clarify acceptable use, uploaded content responsibilities, and AI-assisted output boundaries.",
      "Explain service availability, support, termination, and dispute paths.",
      "Connect enterprise exceptions to negotiated order forms or agreements.",
    ],
    outcomes: [
      "Customers understand the operating boundaries before subscribing.",
      "Billing and entitlement enforcement has a clear commercial basis.",
      "Enterprise teams know which terms can move into negotiated agreements.",
    ],
    implementation: [
      "Review terms alongside pricing, billing, API, AI, and storage workflows.",
      "Keep plan-limit language synchronized with entitlement enforcement.",
      "Route enterprise legal exceptions into the sales and DPA workflow.",
    ],
    proof: [
      ["Usage alignment", "Terms explain plan limits and customer responsibilities."],
      ["AI boundaries", "AI output is positioned as assistance, not legal or compliance certification."],
      ["Enterprise path", "Negotiated commercial terms can override standard self-serve language when contracted."],
    ],
    roi: ["Reduce billing ambiguity.", "Support enforceable entitlements.", "Make legal review more predictable."],
    trust: ["Subscription terms", "Acceptable use", "AI boundaries", "Enterprise agreements"],
    faq: [
      ["Do terms replace buyer obligations?", "No. Customers remain responsible for compliance decisions and buyer representations."],
      ["How do plan limits apply?", "Limits should match the active subscription and be enforced in product workflows."],
      ["Can enterprises negotiate?", "Yes. Enterprise agreements can define custom service, security, and commercial terms."],
    ],
  },
  dpa: {
    scenario:
      "Enterprise customers need a practical data-processing path before supplier records, user data, uploaded evidence, and provider workflows move into production.",
    workflow: [
      "Identify controller, processor, subprocessors, transfer mechanisms, and security measures.",
      "Map data categories to product workflows and retention expectations.",
      "Document customer rights, deletion, assistance, and incident-notification obligations.",
      "Keep DPA language synchronized with trust center and provider changes.",
    ],
    outcomes: [
      "Legal teams can evaluate Terravyr without slowing implementation indefinitely.",
      "Security and privacy obligations are connected to real product workflows.",
      "Customer procurement gets a defensible data-processing narrative.",
    ],
    implementation: [
      "Prepare subprocessor list and security appendix.",
      "Map workspace data flows across auth, database, storage, AI, email, billing, and analytics.",
      "Review DPA whenever infrastructure providers or data flows change materially.",
    ],
    proof: [
      ["Workflow mapping", "Data processing is tied to actual evidence operations."],
      ["Provider visibility", "Subprocessor and transfer language supports legal review."],
      ["Operational alignment", "DPA terms connect to security controls and incident workflows."],
    ],
    roi: ["Speed enterprise legal review.", "Reduce procurement uncertainty.", "Support global customer readiness."],
    trust: ["DPA appendix", "Subprocessors", "Transfer basis", "Incident obligations"],
    faq: [
      ["When is a DPA needed?", "Enterprise customers usually request it before production data moves into the platform."],
      ["Does it cover AI providers?", "AI data flows and provider boundaries should be included when applicable."],
      ["How often should it be reviewed?", "At least annually and whenever significant provider or data-flow changes happen."],
    ],
  },
};

// Per-surface ending headline so no two marketing pages close with the same
// sentence. Surfaces without an entry fall back to defaultDepth.headline.
const headlineBySurface: Record<string, string> = {
  pricing: "Pricing that scales with evidence volume, not seats.",
  docs: "Everything a team needs to operate Terravyr with confidence.",
  integrations: "One evidence layer, wired into the systems you already run.",
  security: "Security engineered for sensitive supply-chain evidence.",
  trust: "Trust built on controls you can verify, not claims.",
  "trust center": "Trust built on controls you can verify, not claims.",
  enterprise: "Enterprise rollout without losing the audit trail.",
  about: "Building the evidence layer for regenerative trade.",
  services: "Implementation that gets a live corridor running fast.",
  solutions: "Evidence systems shaped to each climate-critical workflow.",
  customers: "Teams turning scattered proof into operating advantage.",
  "case studies": "Measurable readiness shifts from real corridors.",
  resources: "Operating guides for climate-evidence teams.",
  blog: "Field-tested thinking on evidence-grade compliance.",
  journal: "Reflections from the field to the boardroom.",
  help: "Get unblocked and back to evidence work fast.",
  support: "Support that treats blocked evidence as urgent.",
  status: "Live platform health, not cosmetic uptime.",
  changelog: "Every customer-visible change, documented.",
  roadmap: "The path from evidence capture to trade infrastructure.",
  contact: "Reach the right Terravyr team without guessing.",
  demo: "See the evidence layer running on real workflows.",
  careers: "Help build the operating system for regenerative trade.",
  search: "Find the evidence workflow you need.",
};

function depthFor(eyebrow: string): PublicDepth {
  const key = eyebrow.trim().toLowerCase();
  const override = depthBySurface[key] || {};
  return {
    headline: headlineBySurface[key] || defaultDepth.headline,
    scenario: override.scenario || defaultDepth.scenario,
    // Deep narrative fields are NOT defaulted: a section only renders when a
    // surface authored its own unique content, so no two pages share a block.
    workflow: override.workflow,
    outcomes: override.outcomes,
    implementation: override.implementation,
    proof: override.proof,
    roi: override.roi,
    trust: override.trust || defaultDepth.trust,
    faq: override.faq || defaultDepth.faq,
  };
}

export function PublicShell({
  eyebrow,
  title,
  copy,
  children,
}: {
  eyebrow: string;
  title: string;
  copy: string;
  children: React.ReactNode;
  /** Accepted for backwards compatibility; the commercial scenario panel is not rendered. */
  hideDepth?: boolean;
}) {
  const heroImage = heroImageFor(eyebrow);
  const depth = depthFor(eyebrow);
  // Deep narrative panels are not part of the current workspace experience.
  const showDepth = false;

  return (
    <main
      className="cinematic-public-shell min-h-screen bg-[#f7f8f4] text-zinc-950"
      data-surface={eyebrow.trim().toLowerCase()}
    >
      <PageViewTracker surface={eyebrow} />
      <header className="fixed left-0 top-0 z-50 flex w-full flex-wrap items-center justify-between border-b border-white/10 bg-green-950/20 px-6 py-4 text-white backdrop-blur-md md:px-12 md:py-5">
        <Link href="/" className="inline-flex items-center gap-2 text-xl font-medium tracking-tighter">
          <Image src="/showcase/brand-symbol.svg" alt="" width={28} height={28} priority />
          <span>{brand.name}</span>
        </Link>
        <nav className="order-3 flex w-full items-center justify-center gap-5 border-t border-white/10 pt-3 text-[10px] font-bold uppercase tracking-[0.12em] text-white/70 lg:order-none lg:w-auto lg:gap-7 lg:border-0 lg:pt-0 lg:text-xs lg:tracking-[0.18em]">
          {publicNav.map((item) => (
            <Link key={item.href} href={item.href} className="transition hover:text-white">
              {item.label}
            </Link>
          ))}
          <a href="https://github.com/lakhyach/terravyr" target="_blank" rel="noreferrer" className="transition hover:text-white">
            Source
          </a>
        </nav>
        <Link
          href="/dashboard"
          className="rounded-full bg-white px-5 py-3 text-xs font-black uppercase tracking-wider text-green-950 transition-all hover:-translate-y-0.5"
        >
          Open Workspace
        </Link>
      </header>
      <section className="relative min-h-[78vh] overflow-hidden bg-green-950 text-white">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-55"
          style={{ backgroundImage: `url('${heroImage}')` }}
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(2,27,13,0.72),rgba(2,27,13,0.5)_44%,rgba(2,27,13,0.94)),radial-gradient(circle_at_72%_26%,rgba(197,255,132,0.12),transparent_30%)]" />
        <div className="container relative z-10 mx-auto flex min-h-[78vh] flex-col justify-end px-6 pb-12 pt-36 md:px-12 md:pb-16">
          <p className="mb-5 w-fit rounded-full border border-white/20 bg-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-[0.16em] text-green-50/80">
            Terravyr · supplier evidence workspace
          </p>
          <p className="text-sm text-green-100/60">{eyebrow}</p>
          <h1 className="mt-6 max-w-5xl wrap-break-word text-5xl font-medium leading-[0.92] tracking-tighter md:text-8xl md:leading-[0.9]">
            {title}
          </h1>
          <div className="mt-8 grid gap-8 md:grid-cols-12">
            <p className="max-w-xl text-sm font-medium leading-relaxed text-green-50/75 md:col-span-5">
              {copy}
            </p>
            <div className="hidden border-t border-white/15 pt-5 text-xs font-bold uppercase tracking-[0.18em] text-white/45 md:col-span-7 md:grid md:grid-cols-3 md:gap-5">
              <span>Evidence graph</span>
              <span>AI extraction</span>
              <span>Draft evidence exports</span>
            </div>
          </div>
        </div>
      </section>
      <section className="relative z-10 container mx-auto px-6 py-20 md:px-12">
        {children}
        {showDepth && <PublicDepthPanel depth={depth} eyebrow={eyebrow} />}
      </section>
      <footer className="container mx-auto grid gap-8 border-t border-zinc-100 px-6 py-10 text-sm text-zinc-400 md:grid-cols-12 md:px-12">
        <div className="grid gap-2 text-xs md:col-span-3">
          <span>©{new Date().getFullYear()} {brand.name}</span>
          <span>Mailing address: Dibrugarh, Assam, India</span>
          <a className="w-fit transition hover:text-green-900" href={`mailto:${brand.email}`}>{brand.email}</a>
        </div>
        <nav className="grid gap-2 md:col-span-6 md:grid-cols-3">
          {footerLinks.map((link) => (
            <Link key={link.href} href={link.href} className="transition hover:text-green-900">
              {link.label}
            </Link>
          ))}
          <Link
            href="/cookies"
            data-cookie-preferences
            className="transition hover:text-green-900"
          >
            Cookie preferences
          </Link>
        </nav>
        <Link href="/dashboard" className="center-item justify-start gap-2 text-green-900 md:col-span-3 md:justify-end">
          Open Workspace <ArrowUpRight className="size-4" />
        </Link>
      </footer>
    </main>
  );
}

function PublicDepthPanel({ depth, eyebrow }: { depth: PublicDepth; eyebrow: string }) {
  return (
    <section className="public-depth-section mt-24 grid gap-6">
      <div className="grid gap-6 lg:grid-cols-12">
        <article className="rounded-sm bg-green-950 p-7 text-white lg:col-span-7">
          <p className="text-sm text-green-100/60">How teams use it</p>
          <h2 className="mt-8 text-5xl font-medium leading-none tracking-tighter">
            {depth.headline}
          </h2>
          <p className="mt-6 max-w-2xl text-sm font-medium leading-relaxed text-green-50/75">
            {depth.scenario}
          </p>
          <Link
            href="/signup"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-xs font-black uppercase tracking-wider text-green-950"
          >
            Create a workspace <ArrowUpRight className="size-4" />
          </Link>
        </article>
        <section className="rounded-sm bg-white p-7 lg:col-span-5">
          <p className="text-sm text-zinc-400">Enterprise trust</p>
          <div className="mt-8 grid grid-cols-2 gap-3">
            {depth.trust.map((item) => (
              <span key={item} className="rounded-full bg-zinc-50 px-4 py-3 text-xs font-black uppercase tracking-wider text-green-900">
                {item}
              </span>
            ))}
          </div>
        </section>
      </div>

      {depth.workflow && depth.workflow.length > 0 && (
        <section className="rounded-sm bg-white p-7">
          <p className="text-sm text-zinc-400">How it works</p>
          <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {depth.workflow.map((step, i) => (
              <article key={i} className="rounded-sm bg-zinc-50 p-5">
                <span className="text-3xl font-medium leading-none tracking-tighter text-green-900">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <p className="mt-4 text-sm font-medium leading-relaxed text-zinc-600">{step}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {depth.outcomes && depth.outcomes.length > 0 && (
        <section className="rounded-sm bg-green-950 p-7 text-white">
          <p className="text-sm text-green-100/60">What changes</p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {depth.outcomes.map((outcome, i) => (
              <article key={i} className="rounded-sm bg-white/10 p-5">
                <p className="text-sm font-medium leading-relaxed text-green-50/80">{outcome}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {Boolean(depth.roi?.length || depth.proof?.length) && (
        <div className="grid gap-6 lg:grid-cols-12">
          {depth.roi && depth.roi.length > 0 && (
            <section className="rounded-sm bg-white p-7 lg:col-span-5">
              <p className="text-sm text-zinc-400">Business value</p>
              <ul className="mt-8 grid gap-4">
                {depth.roi.map((item, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-green-700" />
                    <span className="text-sm font-medium leading-relaxed text-zinc-600">{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {depth.proof && depth.proof.length > 0 && (
            <section className="rounded-sm bg-white p-7 lg:col-span-7">
              <p className="text-sm text-zinc-400">Why it holds up</p>
              <div className="mt-8 grid gap-4 sm:grid-cols-3">
                {depth.proof.map(([label, detail]) => (
                  <article key={label} className="rounded-sm bg-zinc-50 p-5">
                    <p className="text-xs font-black uppercase tracking-[0.16em] text-green-900">{label}</p>
                    <p className="mt-3 text-sm font-medium leading-relaxed text-zinc-500">{detail}</p>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {depth.implementation && depth.implementation.length > 0 && (
        <section className="rounded-sm bg-white p-7">
          <p className="text-sm text-zinc-400">Implementation path</p>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {depth.implementation.map((step, i) => (
              <li key={i} className="rounded-sm bg-zinc-50 p-5">
                <span className="text-xs font-black uppercase tracking-[0.16em] text-zinc-300">Step {i + 1}</span>
                <p className="mt-3 text-sm font-medium leading-relaxed text-zinc-600">{step}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="rounded-sm bg-white p-7">
        <p className="text-sm text-zinc-400">{eyebrow} FAQ</p>
        <div className="mt-8 grid gap-5 md:grid-cols-2 md:gap-x-10">
          {depth.faq.map(([question, answer]) => (
            <details key={question} className="group border-t border-zinc-100 pt-4">
              <summary className="cursor-pointer list-none text-lg font-medium leading-none tracking-tighter text-zinc-950">
                {question}
              </summary>
              <p className="mt-4 text-sm font-medium leading-relaxed text-zinc-500">{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </section>
  );
}

export function PublicCard({
  title,
  body,
  meta,
}: {
  title: string;
  body: string;
  meta?: string;
}) {
  return (
    <article className="min-h-65 rounded-sm border border-green-100/70 bg-green-50/80 p-7 transition-transform duration-200 ease-out transform-gpu hover:-translate-y-0.5">
      <p className="text-xs font-black uppercase tracking-[0.18em] text-green-900">
        {meta || "// Control"}
      </p>
      <h2 className="mt-10 text-3xl font-medium leading-none tracking-tighter text-zinc-950">
        {title}
      </h2>
      <p className="mt-5 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
    </article>
  );
}
