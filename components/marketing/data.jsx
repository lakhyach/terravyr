const stats = [
  { label: "Evidence Lanes", value: 6, tag: "" },
  { label: "Workspace Roles", value: 3, tag: "" },
  { label: "Core Workflows", value: 7, tag: "" },
  { label: "Pricing Tiers", value: 3, tag: "" },
];

const menuLinks = [
  { title: "Home", href: "/" },
  { title: "About Us", href: "/about" },
  { title: "Our Services", href: "/services" },
  { title: "Solutions", href: "/solutions" },
  { title: "Pricing", href: "/pricing" },
  { title: "Case Studies", href: "/case-studies" },
  { title: "Docs", href: "/docs" },
  { title: "Security", href: "/security" },
  { title: "Journal", href: "/journal" },
  { title: "Contact", href: "/contact" },
];

const categories = [
  "All",
  "EUDR",
  "Scope 3",
  "Regenerative MRV",
  "Supplier Risk",
];

const posts = [
  {
    title: "Farm-Level Evidence Is the New Procurement Currency",
    href: "/blog#eudr-2026-evidence-readiness",
    category: "EUDR",
    excerpt:
      "How plot boundaries, legality records, and transaction proofs are becoming essential to global food trade.",
    image: "/images/blog-1.jpg",
    delay: 0,
  },
  {
    title: "How EUDR Changes Supplier Onboarding",
    href: "/blog#eudr-2026-evidence-readiness",
    category: "Supplier Risk",
    excerpt:
      "A practical look at geolocation evidence, due diligence records, and importer-ready supplier workflows.",
    image: "/images/blog-2.jpg",
    delay: 0.2,
  },
  {
    title: "Sustainability Claims Need Audit-Ready Proof",
    href: "/blog#ai-document-extraction-climate-compliance",
    category: "Regenerative MRV",
    excerpt:
      "Why regenerative programs need structured evidence, reviewer trails, and repeatable verification systems.",
    image: "/images/blog-3.png",
    delay: 0.1,
  },
  {
    title: "Building Scope 3 Reports From Real Sourcing Activity",
    href: "/blog#scope-3-supplier-data-quality",
    category: "Scope 3",
    excerpt:
      "Turn farm inputs, logistics, supplier records, and purchase lots into defensible emissions intelligence.",
    image: "/images/blog-4.jpg",
    delay: 0.3,
  },
];

const services = [
  {
    title: "EUDR Supplier Graph",
    href: "/services",
    desc: "Map suppliers, plots, risk zones, ownership records, and chain-of-custody evidence into one defensible system.",
    img: "/images/webp/service-eudr-supplier-graph.webp",
  },
  {
    title: "Scope 3 Intelligence",
    href: "/services",
    desc: "Convert farm activity, inputs, logistics, and procurement records into supplier-level emissions outputs.",
    img: "/images/webp/service-scope-3-intelligence.webp",
  },
  {
    title: "Regenerative MRV",
    href: "/services",
    desc: "Track soil practices, biodiversity indicators, and transition progress with AI-assisted review workflows.",
    img: "/images/webp/service-regenerative-mrv.webp",
  },
  {
    title: "Audit-Ready Packs",
    href: "/services",
    desc: "Generate due-diligence statements, buyer reports, and compliance exports from verified evidence.",
    img: "/images/webp/service-audit-ready-packs.webp",
  },
];

const servicesSubText =
  "  We unify supplier traceability, geolocation proof, Scope 3 evidence, and regenerative claims into one market-access platform.";

const aboutUsContent =
  "At Terravyr, we turn fragmented farm, supplier, satellite, and emissions data into audit-ready evidence for agri-food teams navigating EUDR, Scope 3, and regenerative sourcing commitments.";

const caseStudyContent =
  "Illustrative workflow scenario: a future pilot could explore farm-boundary records, sourcing risk review, and evidence exports. No pilot customers or measured outcomes are represented.";

const eventsContent =
  "For procurement, sustainability, and compliance teams, evidence is now the operating layer between suppliers, auditors, and global market access.";

const benefits = [
  {
    id: "01",
    title: "Compliance Confidence",
    href: "/trust",
    tag: "Evidence systems",
    desc: "Turn scattered supplier documents into structured, reviewable evidence that can survive buyer and regulator scrutiny.",
    variant: "primary", // Dark green card
  },
  {
    id: "02",
    title: "Lower Audit Burden",
    href: "/case-studies",
    tag: "Faster reviews",
    desc: "Reduce manual follow-ups, spreadsheet work, and last-minute reporting chaos across supplier networks.",
    variant: "secondary", // Light zinc card
  },
  {
    id: "03",
    title: "Regenerative Upside",
    href: "/resources",
    tag: "Claims with proof",
    desc: "Move beyond risk reduction into measurable soil, biodiversity, and climate value tied to real sourcing activity.",
    variant: "secondary", // Light zinc card
  },
];

const months = [
  "Jan 2026",
  "Feb 2026",
  "Mar 2026",
  "Apr 2026",
  "May 2026",
  "Jun 2026",
];

export {
  stats,
  menuLinks,
  posts,
  categories,
  caseStudyContent,
  aboutUsContent,
  eventsContent,
  servicesSubText,
  benefits,
  months,
  services,
};
