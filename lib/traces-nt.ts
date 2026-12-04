/**
 * TRACES NT API Client
 *
 * Client for the EU Commission's TRACES NT (Trade Control and Expert System)
 * used for EUDR Due Diligence Statement submission per Regulation (EU) 2023/1115.
 *
 * API documentation: https://webgate.acceptance.ec.europa.eu/tracesnt/content/build/api-docs.html
 *
 * Note: TRACES NT API access requires:
 * 1. EU Login account (European Commission)
 * 2. TRACES NT API credentials (TRACES_NT_CLIENT_ID, TRACES_NT_CLIENT_SECRET)
 * 3. Operator registration in the EU Deforestation portal
 *
 * Set TRACES_NT_BASE_URL=https://webgate.acceptance.ec.europa.eu/tracesnt for staging.
 * Set TRACES_NT_BASE_URL=https://webgate.ec.europa.eu/tracesnt for production.
 */

import type { WorkspaceData } from "@/lib/workspace-data";

const TRACES_BASE_URL =
  process.env.TRACES_NT_BASE_URL ??
  "https://webgate.acceptance.ec.europa.eu/tracesnt";

const CLIENT_ID = process.env.TRACES_NT_CLIENT_ID;
const CLIENT_SECRET = process.env.TRACES_NT_CLIENT_SECRET;
const LIVE_SUBMISSION_ENABLED = process.env.TRACES_NT_LIVE_SUBMISSION_ENABLED === "true";

export type TracesNtSubmissionStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "accepted"
  | "rejected"
  | "cancelled";

export type TracesNtDDS = {
  /** TRACES NT reference number after submission — null when draft-only */
  referenceNumber?: string | null;
  traceRef?: string | null;
  draft?: boolean;
  status: TracesNtSubmissionStatus;
  submittedAt?: string;
  acceptedAt?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  receiptUrl?: string;
};

export type DDSSubmissionPayload = {
  operatorName: string;
  operatorEori?: string;          // EORI number (required for EU operators)
  operatorAddress: string;
  commodities: Array<{
    hsCode: string;               // HS code for the commodity
    description: string;
    quantity: number;
    unit: string;
    countryOfHarvest: string;     // ISO 3166-1 alpha-2
    plotCoordinates?: Array<{ lat: number; lon: number }>;
    deforestationFreeDeclaration: boolean;
    evidenceDocumentRefs: string[];
  }>;
  reportingPeriodStart: string;   // ISO date
  reportingPeriodEnd: string;
  declarationText: string;        // AI-generated or manual narrative
};

/** Check whether TRACES NT is configured in this environment */
export function isTracesNtConfigured(): boolean {
  return Boolean(CLIENT_ID && CLIENT_SECRET);
}

/**
 * Live filing is an explicit production capability. Credentials alone must
 * never turn on an unverified external submission path.
 */
export function isTracesNtLiveEnabled(): boolean {
  return Boolean(
    LIVE_SUBMISSION_ENABLED &&
      isTracesNtConfigured() &&
      !TRACES_BASE_URL.includes("acceptance") &&
      process.env.OPERATOR_EORI_NUMBER &&
      process.env.OPERATOR_ADDRESS,
  );
}

/** Get an OAuth2 token from the EU Login service */
async function getAccessToken(): Promise<string> {
  if (!CLIENT_ID || !CLIENT_SECRET) {
    throw new Error("TRACES NT credentials not configured (TRACES_NT_CLIENT_ID, TRACES_NT_CLIENT_SECRET)");
  }

  const tokenUrl = `${TRACES_BASE_URL}/api/oauth/token`;
  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      scope: "eudr:write",
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`TRACES NT auth failed: ${response.status} ${text.slice(0, 200)}`);
  }

  const data = await response.json() as { access_token: string };
  return data.access_token;
}

/**
 * Build a DDS submission payload from workspace data.
 * This assembles the minimum required fields for EUDR Article 4 compliance.
 */
export function buildDDSPayload(
  data: WorkspaceData,
  options?: { reportingPeriodStart?: string; reportingPeriodEnd?: string }
): DDSSubmissionPayload {
  const year = new Date().getFullYear();
  const periodStart = options?.reportingPeriodStart ?? `${year}-01-01`;
  const periodEnd = options?.reportingPeriodEnd ?? `${year}-12-31`;

  // Map EUDR commodities to HS codes
  const HS_CODES: Record<string, string> = {
    "Palm Oil": "1511.10",
    "Soy": "1201.90",
    "Cocoa": "1801.00",
    "Coffee": "0901.11",
    "Beef": "0201.10",
    "Wood": "4403.11",
    "Rubber": "4001.10",
  };

  // Group suppliers by commodity
  const commodityGroups = new Map<string, typeof data.suppliers>();
  for (const supplier of data.suppliers) {
    const group = commodityGroups.get(supplier.commodity) ?? [];
    group.push(supplier);
    commodityGroups.set(supplier.commodity, group);
  }

  const commodities = Array.from(commodityGroups.entries()).map(([commodity, suppliers]) => {
    const sourcePlots = data.plots.filter(p =>
      suppliers.some(s => s.id === p.supplierId)
    );

    return {
      hsCode: HS_CODES[commodity] ?? "9999.99",
      description: `${commodity} — evidence assembled for EUDR due diligence (not a legal determination)`,
      quantity: sourcePlots.reduce((sum, p) => sum + (p.hectares || 0), 0),
      unit: "hectares",
      countryOfHarvest: suppliers[0]?.country ?? "XX",
      plotCoordinates: sourcePlots
        .filter(p => p.latitude && p.longitude)
        .slice(0, 100)
        .map(p => ({ lat: p.latitude, lon: p.longitude })),
      deforestationFreeDeclaration: true,
      evidenceDocumentRefs: [],
    };
  });

  return {
    operatorName: process.env.OPERATOR_NAME ?? "Operator",
    operatorEori: process.env.OPERATOR_EORI_NUMBER,
    operatorAddress: process.env.OPERATOR_ADDRESS ?? "Address not configured",
    commodities,
    reportingPeriodStart: periodStart,
    reportingPeriodEnd: periodEnd,
    declarationText:
      `This Due Diligence Statement is submitted in accordance with EU Regulation 2023/1115 Article 4. ` +
      `The operator has conducted due diligence across ${data.suppliers.length} registered suppliers ` +
      `with ${Math.round(data.metrics.workspaceReadiness)}% evidence coverage as of ${new Date().toISOString().slice(0, 10)}.`,
  };
}

/**
 * Submit a DDS to TRACES NT.
 * Returns the TRACES NT reference number and status.
 *
 * CRITICAL: When TRACES_NT credentials are not configured, returns a
 * draft-only state — never a fake regulatory filing. No MOCK-DDS,
 * no mock receipt. Caller must distinguish draft from submitted.
 */
export async function submitDDSToTracesNt(payload: DDSSubmissionPayload): Promise<TracesNtDDS> {
  if (!isTracesNtLiveEnabled()) {
    return {
      draft: true,
      traceRef: null,
      referenceNumber: null,
      status: "draft",
      submittedAt: undefined,
      receiptUrl: undefined,
    };
  }

  const token = await getAccessToken();

  const response = await fetch(`${TRACES_BASE_URL}/api/eudr/dds`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
    body: JSON.stringify({
      operatorDetails: {
        name: payload.operatorName,
        eori: payload.operatorEori,
        address: payload.operatorAddress,
      },
      commodities: payload.commodities,
      reportingPeriod: {
        start: payload.reportingPeriodStart,
        end: payload.reportingPeriodEnd,
      },
      declaration: payload.declarationText,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`TRACES NT submission failed: ${response.status} ${text.slice(0, 500)}`);
  }

  const data = await response.json() as {
    referenceNumber: string;
    status: string;
    submittedAt: string;
    receiptUrl?: string;
  };

  return {
    draft: false,
    traceRef: data.referenceNumber,
    referenceNumber: data.referenceNumber,
    status: data.status as TracesNtSubmissionStatus,
    submittedAt: data.submittedAt,
    receiptUrl: data.receiptUrl,
  };
}

/**
 * Get submission status from TRACES NT.
 */
export async function getDDSStatus(referenceNumber: string): Promise<TracesNtDDS> {
  if (!isTracesNtLiveEnabled()) {
    return { draft: true, traceRef: null, referenceNumber: null, status: "draft", submittedAt: undefined };
  }

  const token = await getAccessToken();
  const response = await fetch(`${TRACES_BASE_URL}/api/eudr/dds/${referenceNumber}`, {
    headers: { "Authorization": `Bearer ${token}`, "Accept": "application/json" },
  });

  if (!response.ok) {
    throw new Error(`TRACES NT status check failed: ${response.status}`);
  }

  const data = await response.json() as {
    status: string;
    submittedAt?: string;
    acceptedAt?: string;
    rejectedAt?: string;
    rejectionReason?: string;
    receiptUrl?: string;
  };

  return {
    referenceNumber,
    status: data.status as TracesNtSubmissionStatus,
    submittedAt: data.submittedAt,
    acceptedAt: data.acceptedAt,
    rejectedAt: data.rejectedAt,
    rejectionReason: data.rejectionReason,
    receiptUrl: data.receiptUrl,
  };
}
