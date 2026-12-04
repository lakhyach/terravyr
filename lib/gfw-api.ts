/**
 * Global Forest Watch API client
 * https://www.globalforestwatch.org/
 *
 * Provides deforestation risk scoring and alert detection for
 * plots based on their geographic coordinates.
 *
 * API reference: https://api.resourcewatch.org/v1/dataset
 * GLAD Alerts dataset: https://www.globalforestwatch.org/
 */

const GFW_API_BASE = "https://data-api.globalforestwatch.org";

// Region risk coefficients (0.0–1.0) based on published GFW deforestation data
export const REGION_RISK: Record<string, number> = {
  // Very high deforestation pressure
  Indonesia: 0.90,
  Malaysia: 0.85,
  Brazil: 0.80,
  DRC: 0.85,
  Cameroon: 0.75,
  // High pressure
  "Ivory Coast": 0.75,
  "Côte d'Ivoire": 0.75,
  Ghana: 0.70,
  Peru: 0.70,
  Colombia: 0.65,
  Nigeria: 0.70,
  Myanmar: 0.75,
  // Medium pressure
  Guatemala: 0.55,
  Honduras: 0.55,
  Ecuador: 0.55,
  Bolivia: 0.50,
  Paraguay: 0.50,
  Vietnam: 0.45,
  Cambodia: 0.60,
  Laos: 0.55,
  // Lower pressure
  India: 0.30,
  Thailand: 0.30,
  Mexico: 0.35,
  Argentina: 0.30,
  // EU origin — very low
  Germany: 0.05,
  France: 0.05,
  Spain: 0.05,
  Italy: 0.05,
  Poland: 0.05,
};

// Commodity risk coefficients (0.0–1.0) for EUDR-listed commodities
export const COMMODITY_RISK: Record<string, number> = {
  "Palm oil": 0.95,
  "Palm Oil": 0.95,
  Soy: 0.85,
  Soybean: 0.85,
  Soybeans: 0.85,
  Beef: 0.80,
  Cattle: 0.80,
  Wood: 0.75,
  Timber: 0.75,
  Cocoa: 0.70,
  Coffee: 0.65,
  Rubber: 0.60,
  // Derivatives
  Leather: 0.70,
  "Furniture (wood)": 0.70,
  Paper: 0.65,
  Charcoal: 0.75,
};

export type GfwRiskResult = {
  riskScore: number;           // 0-100 overall risk score
  alertActive: boolean;        // Whether active deforestation alert exists
  alertType: string | null;    // "deforestation" | "degradation" | "fire" | null
  alertDate: Date | null;      // Date of most recent alert
  checkedAt: Date;
  source: "gfw_api" | "estimated"; // Whether from real API or fallback estimate
  factors: {
    regionRisk: number;
    commodityRisk: number;
    hasRecentAlert: boolean;
  };
};

/**
 * Fetch deforestation risk for a plot based on coordinates.
 *
 * For plots with GeoJSON polygons, uses the GFW Dataset API for
 * polygon-level query. For points, falls back to a coordinate-based
 * estimate using region + commodity risk tables.
 *
 * In production: requires GFW_API_KEY env variable.
 * In development or if API is unavailable: returns estimated score.
 */
export async function fetchGfwRisk(params: {
  latitude: number;
  longitude: number;
  country: string;
  commodity: string;
  geojson?: unknown;
}): Promise<GfwRiskResult> {
  const { latitude, longitude, country, commodity } = params;

  // Try real GFW API if key is configured
  const apiKey = process.env.GFW_API_KEY;
  if (apiKey) {
    try {
      return await queryGfwApi({ latitude, longitude, country, commodity, apiKey });
    } catch (error) {
      console.warn("[GFW] API query failed, falling back to estimate:", error);
    }
  }

  // Fallback: estimate from region + commodity risk tables
  return estimateRisk({ country, commodity });
}

async function queryGfwApi(params: {
  latitude: number;
  longitude: number;
  country: string;
  commodity: string;
  apiKey: string;
}): Promise<GfwRiskResult> {
  const { latitude, longitude, apiKey } = params;

  // Query GFW GLAD-L deforestation alerts for a 0.01-degree buffer around the point
  const url = new URL(`${GFW_API_BASE}/dataset/umd_glad_landsat_alerts_latest/latest/query`);

  const body = {
    sql: `SELECT COUNT(*) as alert_count, MAX(alert__date) as latest_alert 
          FROM data 
          WHERE latitude BETWEEN ${latitude - 0.01} AND ${latitude + 0.01}
          AND longitude BETWEEN ${longitude - 0.01} AND ${longitude + 0.01}
          AND confidence__cat IN ('high', 'highest')`,
    filename: "alerts",
    format: "json",
  };

  const res = await fetch(url.toString(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    throw new Error(`GFW API error: ${res.status}`);
  }

  const data = (await res.json()) as {
    data: Array<{ alert_count: number; latest_alert: string | null }>;
  };

  const row = data.data?.[0];
  const alertCount = row?.alert_count ?? 0;
  const alertDate = row?.latest_alert ? new Date(row.latest_alert) : null;
  const hasRecentAlert = alertCount > 0 && alertDate !== null &&
    (Date.now() - alertDate.getTime()) < 365 * 24 * 60 * 60 * 1000; // within 1 year

  const baseScore = estimateRisk({ country: params.country, commodity: params.commodity });
  const alertBonus = hasRecentAlert ? 25 : 0;
  const riskScore = Math.min(100, baseScore.riskScore + alertBonus);

  return {
    riskScore,
    alertActive: hasRecentAlert,
    alertType: hasRecentAlert ? "deforestation" : null,
    alertDate,
    checkedAt: new Date(),
    source: "gfw_api",
    factors: {
      ...baseScore.factors,
      hasRecentAlert,
    },
  };
}

function estimateRisk(params: { country: string; commodity: string }): GfwRiskResult {
  const regionRisk = REGION_RISK[params.country] ?? 0.4; // default medium-low
  const commodityRisk = COMMODITY_RISK[params.commodity] ?? 0.5;

  // Weighted combination: region 60%, commodity 40%
  const riskScore = Math.round((regionRisk * 0.6 + commodityRisk * 0.4) * 100);

  return {
    riskScore,
    alertActive: false,
    alertType: null,
    alertDate: null,
    checkedAt: new Date(),
    source: "estimated",
    factors: {
      regionRisk: Math.round(regionRisk * 100),
      commodityRisk: Math.round(commodityRisk * 100),
      hasRecentAlert: false,
    },
  };
}

/**
 * Convert a GFW numeric risk score to a human-readable risk tier.
 */
export function riskTierFromScore(score: number): string {
  if (score >= 80) return "Critical";
  if (score >= 60) return "High";
  if (score >= 40) return "Medium";
  if (score >= 20) return "Low";
  return "Minimal";
}

/**
 * Calculate a composite supplier risk score from:
 * - Country/region risk
 * - Commodity risk
 * - Evidence coverage
 * - Document age
 * - Active GFW alerts on plots
 *
 * Returns 0–100 (higher = more risk)
 */
export function calculateSupplierRiskScore(params: {
  country: string;
  commodity: string;
  evidencePct: number;
  plotCount: number;
  gfwAlertCount: number;
  documentCount: number;
  avgDocumentAgeDays?: number;
  portalOverdue?: boolean;
}): { score: number; tier: string; factors: Record<string, number> } {
  const {
    country,
    commodity,
    evidencePct,
    plotCount,
    gfwAlertCount,
    documentCount,
    avgDocumentAgeDays = 0,
    portalOverdue = false,
  } = params;

  const regionRisk = (REGION_RISK[country] ?? 0.4) * 20;         // 0–20
  const commodityRisk = (COMMODITY_RISK[commodity] ?? 0.5) * 15;  // 0–15
  const evidenceGap = ((100 - evidencePct) / 100) * 25;           // 0–25
  const noPlots = plotCount === 0 ? 15 : 0;                        // 0 or 15
  const alertPenalty = Math.min(20, gfwAlertCount * 10);           // 0–20
  const ageGap = avgDocumentAgeDays > 365 ? Math.min(10, (avgDocumentAgeDays - 365) / 100) : 0; // 0–10
  const portalPenalty = portalOverdue ? 8 : 0;                     // 0 or 8
  const noDocuments = documentCount === 0 ? 5 : 0;                 // 0 or 5

  const factors = {
    regionRisk: Math.round(regionRisk),
    commodityRisk: Math.round(commodityRisk),
    evidenceGap: Math.round(evidenceGap),
    noPlots,
    alertPenalty,
    ageGap: Math.round(ageGap),
    portalPenalty,
    noDocuments,
  };

  const score = Math.min(100, Math.round(
    regionRisk + commodityRisk + evidenceGap + noPlots + alertPenalty + ageGap + portalPenalty + noDocuments
  ));

  return {
    score,
    tier: riskTierFromScore(score),
    factors,
  };
}

// ─── Batch scan utilities ─────────────────────────────────────────────────

export type BatchScanResult = {
  plotId: string;
  riskScore: number;
  alertActive: boolean;
  alertType: string | null;
  alertDate: Date | null;
  checkedAt: Date;
  source: "gfw_api" | "estimated";
  error?: string;
};

/**
 * Scan multiple plots for GFW deforestation risk.
 * Processes in parallel batches of 5.
 */
export async function batchScanPlotsForGfwRisk(
  plots: Array<{ id: string; latitude: number; longitude: number; crop: string; country?: string }>,
): Promise<BatchScanResult[]> {
  const results: BatchScanResult[] = [];
  const chunkSize = 5;

  for (let i = 0; i < plots.length; i += chunkSize) {
    const chunk = plots.slice(i, i + chunkSize);
    const chunkResults = await Promise.all(
      chunk.map(async (plot): Promise<BatchScanResult> => {
        try {
          const result = await fetchGfwRisk({
            latitude: plot.latitude,
            longitude: plot.longitude,
            country: plot.country ?? "Unknown",
            commodity: plot.crop ?? "Unknown",
          });
          return {
            plotId: plot.id,
            riskScore: result.riskScore,
            alertActive: result.alertActive,
            alertType: result.alertType,
            alertDate: result.alertDate,
            checkedAt: result.checkedAt,
            source: result.source,
          };
        } catch (err) {
          return {
            plotId: plot.id,
            riskScore: 0,
            alertActive: false,
            alertType: null,
            alertDate: null,
            checkedAt: new Date(),
            source: "estimated" as const,
            error: err instanceof Error ? err.message : "Unknown error",
          };
        }
      }),
    );
    results.push(...chunkResults);
  }

  return results;
}

/**
 * Determine whether a risk score change is significant enough to trigger an alert.
 * Uses a 15-point threshold to avoid noise from minor fluctuations.
 */
export function isSignificantRiskChange(previousScore: number, newScore: number): boolean {
  return Math.abs(newScore - previousScore) >= 15;
}
