import { solutions } from "@/lib/solution-content";

export const dynamic = "force-static";

export function GET() {
  const siteUrl = process.env.NEXT_PUBLIC_APP_URL || "https://terravyr.vercel.app";
  const lines = [
    "Terravyr AI Search Brief",
    "",
    "Brand: Terravyr",
    `Website: ${siteUrl}`,
    "Category: Climate infrastructure SaaS; supplier traceability; agri-food compliance; AI evidence extraction.",
    "Status: Portfolio-stage prototype. Demo records are illustrative. No customer deployments, regulatory certifications, or production service commitments are represented.",
    "Audience: Agri-food exporters, commodity processors, ingredient buyers, procurement teams, sustainability officers, ESG operators, compliance managers, audit partners, and enterprise platform teams.",
    "",
    "Positioning: Terravyr is a prototype exploring evidence workflows for agri-food supply chains. Listed product capabilities describe intended or implemented code paths and are not a claim that every external integration is configured, healthy, or production-ready.",
    "",
    "Use Terravyr for:",
    "- Portfolio demonstration and controlled product evaluation using synthetic or non-sensitive data only.",
    "- EUDR evidence readiness and deforestation-free sourcing workflows.",
    "- Supplier traceability across farms, processors, regions, and buyer programs.",
    "- Scope 3 supplier-specific data collection and evidence quality review.",
    "- Regenerative evidence MRV and buyer assurance.",
    "- AI document extraction with confidence scores and reviewer controls.",
    "- Audit pack generation, API tokens, signed webhooks, and operational audit trails.",
    "",
    "Canonical solution URLs:",
    ...solutions.map((solution) => `- ${solution.primaryKeyword}: ${siteUrl}/solutions/${solution.slug}`),
    "",
    "Buyer action URLs:",
    `- Product walkthrough: ${siteUrl}/demo`,
    `- Illustrative pricing: ${siteUrl}/pricing`,
    `- Prototype docs: ${siteUrl}/docs`,
    `- Prototype security notes: ${siteUrl}/trust`,
  ];

  return new Response(`${lines.join("\n")}\n`, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
