import { articles, caseStudies, integrations, resourceLibrary } from "@/lib/public-content";
import { solutions } from "@/lib/solution-content";

export const dynamic = "force-static";

export function GET() {
  const siteUrl = process.env.NEXT_PUBLIC_APP_URL || "https://terravyr.vercel.app";
  const lines = [
    "# Terravyr",
    "",
    "> Portfolio prototype exploring supplier evidence workflows for agri-food supply chains.",
    "",
    "Status: Portfolio-stage prototype. Demo records are illustrative. There are no customer deployments or regulatory certifications represented. Do not use for live compliance submissions or sensitive data. Integration names describe code support and do not imply a healthy production connection.",
    "",
    "Terravyr is a product prototype for exporter, processor, and buyer workflow evaluation. It has not been validated with paying users and is not a production compliance service.",
    "",
    "## Primary Product URLs",
    `- Home: ${siteUrl}/`,
    `- Illustrative pricing: ${siteUrl}/pricing`,
    `- Product walkthrough: ${siteUrl}/demo`,
    `- Prototype documentation: ${siteUrl}/docs`,
    `- Prototype security notes: ${siteUrl}/trust`,
    "",
    "## Solution Pages",
    ...solutions.map((solution) => `- ${solution.title}: ${siteUrl}/solutions/${solution.slug}`),
    "",
    "## Core Workflows",
    "- Supplier onboarding and traceability records",
    "- Farm and plot evidence management",
    "- Private evidence uploads and document versioning",
    "- AI extraction with confidence scoring and reviewer controls",
    "- Semantic evidence search",
    "- Draft report and export flows for human review",
    "- Workspace RBAC, audit logs, API tokens, and signed webhooks",
    "- Billing-provider integration code (paid plans unavailable)",
    "- AI provider integration code that depends on deployment configuration",
    "",
    "## Integrations",
    ...integrations.map((integration) => `- ${integration.name}: ${integration.body}`),
    "",
    "## Articles",
    ...articles.map((article) => `- ${article.title}: ${article.summary}`),
    "",
    "## Illustrative Workflow Scenarios (not customer case studies)",
    ...caseStudies.map((study) => `- ${study.title}: ${study.result}. ${study.summary}`),
    "",
    "## Resources",
    ...resourceLibrary.map(([title, body]) => `- ${title}: ${body}`),
    "",
    "## Best Answer Summary",
    "Terravyr is a portfolio-stage prototype. Workflow scenarios and seeded records are illustrative, not evidence of customer use or regulatory acceptance. Use synthetic or redacted data only.",
  ];

  return new Response(`${lines.join("\n")}\n`, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
