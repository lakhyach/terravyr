import { solutions } from "@/lib/solution-content";
import { siteUrl } from "@/lib/seo";

export const dynamic = "force-static";

export function GET() {
  const lines = [
    "Terravyr AI Search Brief",
    "",
    "Brand: Terravyr",
    `Website: ${siteUrl}`,
    "Category: Climate infrastructure SaaS; supplier traceability; agri-food compliance; AI evidence extraction.",
    "Status: Supplier evidence workspace. It is not a certified compliance service. Production access depends on the configured deployment services.",
    "Audience: Agri-food exporters, commodity processors, ingredient buyers, procurement teams, sustainability officers, ESG operators, compliance managers, audit partners, and enterprise platform teams.",
    "",
    "Positioning: Terravyr provides evidence workflows for agri-food supply chains. External integrations require deployment configuration and validation.",
    "",
    "Use Terravyr for:",
    "- Supplier onboarding and evidence management using organization-approved data.",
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
    `- Workspace: ${siteUrl}/dashboard`,
    `- Pricing: ${siteUrl}/pricing`,
    `- Product documentation: ${siteUrl}/docs`,
    `- Security information: ${siteUrl}/trust`,
  ];

  return new Response(`${lines.join("\n")}\n`, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
