/**
 * Feature flags — control V4 feature rollout via environment variables.
 * Set the corresponding env var to "true" to enable.
 *
 * Local dev: add to .env.local
 * Production: set in Vercel / Render dashboard
 */
export const FEATURE_FLAGS = {
  /** Interactive MapLibre geospatial traceability map */
  GEOSPATIAL_MAP: process.env.FEATURE_MAP === "true",

  /** AI Compliance Copilot chat panel */
  AI_COPILOT: process.env.FEATURE_AI_COPILOT === "true",

  /** AI Risk Analyst predictive scoring */
  AI_RISK_ANALYST: process.env.FEATURE_AI_RISK === "true",

  /** AI Due Diligence Statement generator */
  AI_DDS_GENERATOR: process.env.FEATURE_AI_DDS === "true",

  /** TRACES NT regulatory submission integration */
  TRACES_NT_SUBMISSION: process.env.FEATURE_TRACES === "true",

  /** Multi-step approval workflow engine */
  APPROVAL_WORKFLOWS: process.env.FEATURE_WORKFLOWS === "true",

  /** Premium PDF reports V2 (ToC, charts, signature) */
  PREMIUM_REPORTS: process.env.FEATURE_REPORTS_V2 === "true",

  /** Enterprise billing tier */
  ENTERPRISE_TIER: process.env.FEATURE_ENTERPRISE === "true",

  /** Global Forest Watch deforestation intelligence */
  GFW_INTELLIGENCE: process.env.FEATURE_GFW === "true",

  /** Supply chain graph visualization */
  SUPPLY_CHAIN_GRAPH: process.env.FEATURE_SUPPLY_GRAPH === "true",

  /** Evidence lifecycle state machine with expiry tracking */
  EVIDENCE_LIFECYCLE: process.env.FEATURE_EVIDENCE_LIFECYCLE === "true",

  /** Global ⌘K command bar */
  COMMAND_BAR: process.env.FEATURE_COMMAND_BAR === "true",

  /** MCP (Model Context Protocol) server integration */
  MCP_SERVER: process.env.FEATURE_MCP === "true",
} as const;

export type FeatureFlag = keyof typeof FEATURE_FLAGS;

/** Check if a feature flag is enabled. Returns false for unknown keys. */
export function isFeatureEnabled(flag: FeatureFlag): boolean {
  return FEATURE_FLAGS[flag] === true;
}
