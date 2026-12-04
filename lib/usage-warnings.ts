type UsageSnapshot = {
  usage: Record<string, number>;
  limits: Record<string, number | boolean>;
};

export type UsageWarning = {
  key: string;
  label: string;
  used: number;
  limit: number | boolean;
  ratio: number;
  severity: "ok" | "warning" | "critical" | "blocked";
  upgradeHint: string;
};

const FEATURE_LABELS: Record<string, string> = {
  suppliers: "Suppliers",
  plots: "Plots",
  documents: "Documents",
  seats: "Seats",
  exportsMonthly: "Exports this month",
  aiCreditsMonthly: "AI credits this month",
  storageGb: "Storage GB",
  apiCallsMonthly: "API calls this month",
  apiTokens: "API tokens",
  webhooks: "Webhooks",
};

export function buildUsageWarnings(snapshot: UsageSnapshot, _planId: string): UsageWarning[] {
  const warnings: UsageWarning[] = [];
  for (const [key, used] of Object.entries(snapshot.usage)) {
    const limit = snapshot.limits[key];
    if (typeof limit !== "number" || limit <= 0) continue;
    const ratio = used / limit;
    const severity = ratio >= 1 ? "blocked" : ratio >= 0.95 ? "critical" : ratio >= 0.8 ? "warning" : "ok";
    if (severity === "ok") continue;
    warnings.push({
      key,
      label: FEATURE_LABELS[key] ?? key,
      used,
      limit,
      ratio,
      severity,
      upgradeHint: severity === "blocked" ? `Plan limit reached for ${FEATURE_LABELS[key] ?? key}. Upgrade to continue.` : `Approaching ${FEATURE_LABELS[key] ?? key} limit. Plan an upgrade.`,
    });
  }
  return warnings.sort((a, b) => b.ratio - a.ratio);
}

export function projectedOveragePct(snapshot: UsageSnapshot) {
  const ratios: number[] = [];
  for (const [key, used] of Object.entries(snapshot.usage)) {
    const limit = snapshot.limits[key];
    if (typeof limit !== "number" || limit <= 0) continue;
    ratios.push(used / limit);
  }
  if (!ratios.length) return 0;
  return Math.round(Math.max(...ratios) * 100);
}
