import { articles, caseStudies, integrations, resourceLibrary } from "@/lib/public-content";
import { siteUrl } from "@/lib/seo";
import { solutions } from "@/lib/solution-content";

export const dynamic = "force-static";

export function GET() {
  const lines = [
    "# Terravyr",
    "",
    "> Supplier evidence workspace for agri-food supply chains.",
    "",
    "Status: Terravyr provides supplier, plot, evidence, review, and report workflows. It is not a certified compliance service. Do not use for regulatory submissions until your organization has validated the outputs and controls.",
    "",
    "Terravyr is a supplier evidence workspace for exporters, processors, and buyers.",
    "",
    "## Primary Product URLs",
    `- Home: ${siteUrl}/`,
    `- Pricing: ${siteUrl}/pricing`,
    `- Workspace: ${siteUrl}/dashboard`,
    `- Product documentation: ${siteUrl}/docs`,
    `- Security: ${siteUrl}/trust`,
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
