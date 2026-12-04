export type SolutionContent = {
  slug: string;
  title: string;
  metaTitle: string;
  description: string;
  eyebrow: string;
  primaryKeyword: string;
  buyer: string;
  problem: string;
  outcome: string;
  capabilities: string[];
  workflow: string[];
  proofPoints: string[];
  faqs: Array<{
    question: string;
    answer: string;
  }>;
};

export const solutions: SolutionContent[] = [
  {
    slug: "climate-infrastructure-software",
    title: "Climate infrastructure software for evidence-led supply chains",
    metaTitle: "Climate Infrastructure Software | Terravyr",
    description:
      "Terravyr gives agri-food operators one operating layer for supplier evidence, climate-risk records, AI extraction, audit packs, and enterprise integrations.",
    eyebrow: "Climate Infrastructure",
    primaryKeyword: "climate infrastructure software",
    buyer: "Sustainability, procurement, and enterprise operations teams coordinating high-volume supplier evidence.",
    problem:
      "Climate programs collapse when documents, supplier declarations, plot coordinates, emissions records, and audit notes live in disconnected systems.",
    outcome:
      "Terravyr turns climate evidence into a governed workspace where every record is searchable, versioned, reviewed, and export-ready.",
    capabilities: [
      "Workspace-scoped supplier, plot, evidence, report, and activity records.",
      "AI extraction with prompt versions, confidence scores, reviewer controls, and retry queues.",
      "Audit-ready exports, signed webhooks, API tokens, billing usage, and enterprise activity trails.",
      "Private evidence storage, semantic retrieval, RBAC, and operational health checks.",
    ],
    workflow: [
      "Invite suppliers or internal teams into a governed workspace.",
      "Collect documents, geolocation evidence, declarations, and emissions records.",
      "Run AI extraction and reviewer validation against configured evidence requirements.",
      "Generate audit packs, export reports, or sync updates into enterprise systems.",
    ],
    proofPoints: [
      "Built for EUDR, Scope 3, regenerative evidence, and buyer assurance workflows.",
      "Supports Stripe, Razorpay, and PayPal billing paths for global and India-first adoption.",
      "Designed for Postgres persistence, S3/R2 storage, Redis-backed queues, and AI provider failover.",
    ],
    faqs: [
      {
        question: "Who uses Terravyr climate infrastructure software?",
        answer:
          "Terravyr is built for exporters, processors, ingredient buyers, sustainability teams, compliance operators, and audit partners managing supplier evidence at scale.",
      },
      {
        question: "How is Terravyr different from a spreadsheet-based compliance process?",
        answer:
          "Terravyr persists supplier evidence, documents, AI outputs, reviewer actions, exports, and billing usage in connected workflows with audit logs and role-based access.",
      },
    ],
  },
  {
    slug: "eudr-compliance-software",
    title: "EUDR compliance software for deforestation-free evidence",
    metaTitle: "EUDR Compliance Software | Terravyr",
    description:
      "Build an operational evidence graph for supplier identity, geolocation, legality documents, deforestation-risk review, and buyer-ready due diligence packs.",
    eyebrow: "EUDR Compliance",
    primaryKeyword: "EUDR compliance software",
    buyer: "Exporters, processors, importers, and buyer compliance teams preparing deforestation-free sourcing evidence.",
    problem:
      "EUDR readiness requires more than declarations. Teams need plot-level evidence, document provenance, risk review, and repeatable due diligence exports.",
    outcome:
      "Terravyr gives teams a structured EUDR workflow that keeps supplier records, plot evidence, AI extraction, review history, and exports connected.",
    capabilities: [
      "Supplier onboarding with commodity, region, risk, and buyer-request context.",
      "Plot and farm records for geolocation, crop metadata, and deforestation-risk flags.",
      "Evidence uploads with document status, version history, AI summaries, and confidence scoring.",
      "Audit-pack exports for due diligence statement preparation and buyer assurance.",
    ],
    workflow: [
      "Create a workspace for an export corridor, buyer program, or supplier network.",
      "Register suppliers and plot-level evidence before shipment or buyer review.",
      "Validate missing evidence, risk notes, document extraction, and review assignments.",
      "Export a buyer-ready audit pack with provenance and activity history.",
    ],
    proofPoints: [
      "Maps to practical EUDR readiness: supplier identity, geolocation, legality, risk, and due diligence evidence.",
      "Keeps reviewers in control of AI output instead of treating summaries as final compliance decisions.",
      "Supports API and webhook handoffs into buyer systems and enterprise compliance stacks.",
    ],
    faqs: [
      {
        question: "Can Terravyr replace EUDR spreadsheets?",
        answer:
          "Terravyr can replace spreadsheet-heavy evidence tracking by giving each supplier, plot, evidence file, AI extraction, and report a persistent workspace record.",
      },
      {
        question: "Does Terravyr create official EUDR due diligence statements?",
        answer:
          "Terravyr prepares the evidence architecture, review trail, and exportable audit packs that teams use to support due diligence workflows and buyer submissions.",
      },
    ],
  },
  {
    slug: "supplier-traceability-platform",
    title: "Supplier traceability platform for agri-food evidence networks",
    metaTitle: "Supplier Traceability Platform | Terravyr",
    description:
      "Unify supplier onboarding, plot records, evidence uploads, AI review queues, audit trails, and buyer exports in one connected operating system.",
    eyebrow: "Supplier Traceability",
    primaryKeyword: "supplier traceability platform",
    buyer: "Procurement, supplier-responsibility, and compliance teams managing distributed farm and processor networks.",
    problem:
      "Supplier traceability breaks when teams can see supplier names but cannot verify documents, plots, risk status, and reviewer decisions together.",
    outcome:
      "Terravyr connects supplier records to evidence, risk review, AI extraction, reports, and activity logs so buyer-facing trust is grounded in operational data.",
    capabilities: [
      "Supplier graph with risk scoring, commodity context, contact metadata, and evidence readiness.",
      "Farm and plot management with geolocation and compliance status.",
      "Search and filters across suppliers, documents, reports, and semantic evidence matches.",
      "Invites, workspace roles, notifications, and audit activity for collaboration.",
    ],
    workflow: [
      "Onboard supplier networks with roles, regions, commodities, and evidence requirements.",
      "Collect documents and plot metadata from suppliers or internal operators.",
      "Use AI extraction and review queues to identify missing or inconsistent evidence.",
      "Share exports, reports, and webhook updates with buyers, auditors, or internal systems.",
    ],
    proofPoints: [
      "Designed for supplier networks that need repeatable proof, not one-off document folders.",
      "Combines operational workflows with executive-ready dashboards and export history.",
      "Supports tenant isolation and enterprise trust controls for multi-team programs.",
    ],
    faqs: [
      {
        question: "What supplier data can Terravyr track?",
        answer:
          "Terravyr tracks supplier identity, region, commodity, risk, evidence readiness, related plots, documents, reports, activity, billing usage, and workflow state.",
      },
      {
        question: "Can external suppliers collaborate inside Terravyr?",
        answer:
          "Terravyr includes invite flows, role-based access, notifications, and workspace membership foundations for supplier and collaborator workflows.",
      },
    ],
  },
  {
    slug: "scope-3-supplier-data",
    title: "Scope 3 supplier data workflows with evidence quality controls",
    metaTitle: "Scope 3 Supplier Data Software | Terravyr",
    description:
      "Move Scope 3 supplier programs from annual spreadsheet requests into recurring evidence collection, document intelligence, and confidence-scored review cycles.",
    eyebrow: "Scope 3 Data",
    primaryKeyword: "Scope 3 supplier data software",
    buyer: "ESG operators, procurement teams, and sustainability analysts collecting supplier-specific emissions evidence.",
    problem:
      "Scope 3 programs often rely on annual averages because supplier-specific records are hard to request, normalize, review, and keep current.",
    outcome:
      "Terravyr creates a recurring supplier-data workflow where documents, AI extraction, confidence scoring, usage analytics, and audit trails stay connected.",
    capabilities: [
      "Supplier-specific evidence requests and document intake.",
      "AI extraction for emissions, certifications, process notes, and reviewer summaries.",
      "Semantic search across workspace evidence for recurring reporting cycles.",
      "Exportable reports and activity histories for assurance and internal review.",
    ],
    workflow: [
      "Define supplier cohorts by commodity, region, buyer program, or reporting need.",
      "Collect evidence files and structured data through workspace workflows.",
      "Review AI-extracted values, missing evidence, and confidence signals.",
      "Export reporting inputs and retain a defensible evidence trail for each cycle.",
    ],
    proofPoints: [
      "Built for recurring supplier evidence operations rather than annual reporting scrambles.",
      "Preserves extraction metadata and reviewer judgment for auditability.",
      "Pairs evidence workflows with lifecycle analytics and customer health signals.",
    ],
    faqs: [
      {
        question: "Does Terravyr calculate final Scope 3 emissions inventories?",
        answer:
          "Terravyr focuses on the supplier evidence, extraction, review, and provenance layer that improves the quality of Scope 3 inputs and reporting workflows.",
      },
      {
        question: "Can teams search across supplier evidence?",
        answer:
          "Yes. Terravyr supports semantic search foundations so teams can retrieve evidence and related context across documents, suppliers, reports, and activity records.",
      },
    ],
  },
  {
    slug: "regenerative-evidence-mrv",
    title: "Regenerative evidence MRV for buyer-ready trust",
    metaTitle: "Regenerative Evidence MRV | Terravyr",
    description:
      "Capture regenerative practice evidence, field documents, supplier updates, AI extraction notes, and review history for buyer and assurance workflows.",
    eyebrow: "Regenerative MRV",
    primaryKeyword: "regenerative evidence MRV",
    buyer: "Regenerative agriculture programs, commodity teams, and sustainability operators translating field activity into buyer proof.",
    problem:
      "Regenerative claims lose trust when practice evidence, documents, reviewer comments, and supplier context are scattered across tools.",
    outcome:
      "Terravyr structures regenerative evidence as an auditable operating layer with persistent records, reviewer controls, exports, and enterprise integrations.",
    capabilities: [
      "Evidence uploads for practice records, certifications, field notes, and program documentation.",
      "Supplier and plot records connected to regenerative evidence state.",
      "AI summaries and confidence scoring that remain reviewable before buyer use.",
      "Exportable audit packs and webhook events for buyer-facing assurance.",
    ],
    workflow: [
      "Create regenerative program workspaces by buyer, region, commodity, or cohort.",
      "Collect practice evidence and field documentation into persistent records.",
      "Use AI extraction to summarize claims, missing evidence, and reviewer follow-ups.",
      "Package evidence for buyer assurance, internal governance, or external audits.",
    ],
    proofPoints: [
      "Turns regenerative storytelling into reviewable evidence infrastructure.",
      "Supports evidence versioning, activity logs, exports, and role-based review foundations.",
      "Gives buyer teams a cleaner path from field evidence to defensible claims.",
    ],
    faqs: [
      {
        question: "Is Terravyr an MRV platform or a compliance platform?",
        answer:
          "Terravyr sits in the evidence infrastructure layer across regenerative MRV, EUDR, supplier traceability, and Scope 3 workflows.",
      },
      {
        question: "How does Terravyr protect against weak regenerative claims?",
        answer:
          "Terravyr keeps source evidence, AI confidence, reviewer actions, and export history connected so teams can challenge, improve, or reject unsupported claims.",
      },
    ],
  },
  {
    slug: "ai-evidence-extraction",
    title: "AI evidence extraction for climate compliance operations",
    metaTitle: "AI Evidence Extraction | Terravyr",
    description:
      "Use AI extraction as production infrastructure: queued jobs, prompt versions, confidence scores, semantic retrieval, cost tracking, and provider fallback.",
    eyebrow: "AI Evidence",
    primaryKeyword: "AI evidence extraction",
    buyer: "Compliance operators, analysts, and platform teams automating document-heavy evidence workflows.",
    problem:
      "Generic AI summaries are not enough for climate compliance because teams need provenance, repeatability, review controls, and operational resilience.",
    outcome:
      "Terravyr routes extraction through production-grade AI workflows with queueing, retries, confidence normalization, semantic search, and automatic provider failover.",
    capabilities: [
      "Structured extraction for evidence files and compliance summaries.",
      "Prompt version tracking, token/cost foundations, and AI usage analytics.",
      "Embeddings and semantic retrieval over workspace evidence.",
      "Provider failover, retries, rate limits, and graceful degradation.",
    ],
    workflow: [
      "Upload or ingest supplier evidence documents into a workspace.",
      "Queue AI extraction jobs with configured prompt versions and validation rules.",
      "Review extracted summaries, confidence signals, missing evidence, and follow-up actions.",
      "Search, export, or sync validated intelligence into reports and enterprise workflows.",
    ],
    proofPoints: [
      "Designed for production compliance workflows, not chatbot-style decoration.",
      "Provider failover keeps extraction available with low latency when needed.",
      "Keeps AI outputs tied to documents, jobs, prompt versions, and reviewer decisions.",
    ],
    faqs: [
      {
        question: "How does Terravyr keep AI extraction available?",
        answer:
          "Terravyr uses automatic provider failover for low-latency extraction and validation, so AI workflows stay available even if a single provider is degraded.",
      },
      {
        question: "How does Terravyr reduce AI hallucination risk?",
        answer:
          "Terravyr stores prompt versions, confidence scores, source document context, reviewer status, and extraction metadata so AI output remains reviewable and auditable.",
      },
    ],
  },
];

export function findSolution(slug: string) {
  return solutions.find((solution) => solution.slug === slug);
}
