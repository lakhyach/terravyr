/**
 * Evidence Lifecycle Management
 * Manages evidence document state transitions, expiry tracking, and retention enforcement.
 *
 * State machine:
 *   active → expiring (30 days before expiresAt) → expired → retained (legal hold)
 *   active → retained (manual legal hold)
 *   expired → retained (legal hold applied)
 */

import { getPrisma, withDatabaseRetry } from "@/lib/db";

export type EvidenceLifecycleState = "active" | "expiring" | "expired" | "retained";

const EXPIRY_WARNING_DAYS = 30;
const LEGAL_HOLD_YEARS = 5; // EUDR Article 9(4): 5 year retention

/**
 * Compute the current lifecycle state for an evidence document.
 */
export function computeLifecycleState(params: {
  expiresAt: Date | null;
  retainUntil: Date | null;
  currentState?: string | null;
}): EvidenceLifecycleState {
  const { expiresAt, retainUntil } = params;
  const now = new Date();

  // Legal hold always wins
  if (retainUntil && retainUntil > now) return "retained";

  if (!expiresAt) return "active";

  const msToExpiry = expiresAt.getTime() - now.getTime();
  const daysToExpiry = msToExpiry / (1000 * 60 * 60 * 24);

  if (daysToExpiry <= 0) return "expired";
  if (daysToExpiry <= EXPIRY_WARNING_DAYS) return "expiring";
  return "active";
}

/**
 * Apply legal hold to an evidence document (5-year EUDR retention).
 * Called after EUDR DDS submission.
 */
export async function applyLegalHold(documentId: string, workspaceId: string): Promise<void> {
  const prisma = getPrisma();
  const retainUntil = new Date();
  retainUntil.setFullYear(retainUntil.getFullYear() + LEGAL_HOLD_YEARS);

  await withDatabaseRetry(
    () =>
      prisma.$transaction([
        prisma.evidenceDocument.updateMany({
          where: { id: documentId, workspaceId },
          data: { retainUntil, lifecycleState: "retained" },
        }),
        prisma.auditLog.create({
          data: {
            workspaceId,
            action: "evidence.legal_hold_applied",
            entity: "evidence_document",
            metadata: { documentId, retainUntil: retainUntil.toISOString(), reason: "EUDR_5_YEAR_RETENTION" },
          },
        }),
      ]),
    { label: "evidence-legal-hold" },
  );
}

/**
 * Run the lifecycle state machine on all documents in a workspace.
 * Updates `lifecycleState` for any documents whose state has changed.
 * Should be called by a scheduled job (daily cron).
 */
export async function syncEvidenceLifecycleStates(workspaceId: string): Promise<{
  updated: number;
  expiring: number;
  expired: number;
}> {
  const prisma = getPrisma();

  const documents = await withDatabaseRetry(
    () =>
      prisma.evidenceDocument.findMany({
        where: { workspaceId },
        select: { id: true, expiresAt: true, retainUntil: true, lifecycleState: true },
      }),
    { label: "evidence-lifecycle-scan" },
  );

  let updated = 0;
  let expiring = 0;
  let expired = 0;

  const updates: Array<{ id: string; lifecycleState: EvidenceLifecycleState }> = [];

  for (const doc of documents) {
    const newState = computeLifecycleState({
      expiresAt: doc.expiresAt,
      retainUntil: doc.retainUntil,
      currentState: doc.lifecycleState,
    });

    if (newState !== doc.lifecycleState) {
      updates.push({ id: doc.id, lifecycleState: newState });
      updated++;
    }

    if (newState === "expiring") expiring++;
    if (newState === "expired") expired++;
  }

  // Batch update in chunks of 50
  if (updates.length > 0) {
    for (let i = 0; i < updates.length; i += 50) {
      const chunk = updates.slice(i, i + 50);
      await withDatabaseRetry(
        () =>
          prisma.$transaction(
            chunk.map((update) =>
              prisma.evidenceDocument.update({
                where: { id: update.id },
                data: { lifecycleState: update.lifecycleState, updatedAt: new Date() },
              })
            )
          ),
        { label: "evidence-lifecycle-update" },
      );
    }
  }

  return { updated, expiring, expired };
}

/**
 * Get documents expiring within N days for a workspace.
 * Used for dashboard widgets and email reminders.
 */
export async function getExpiringDocuments(workspaceId: string, withinDays: number = 30) {
  const prisma = getPrisma();
  const cutoff = new Date(Date.now() + withinDays * 24 * 60 * 60 * 1000);

  return withDatabaseRetry(
    () =>
      prisma.evidenceDocument.findMany({
        where: {
          workspaceId,
          expiresAt: { gt: new Date(), lte: cutoff },
          lifecycleState: { in: ["active", "expiring"] },
        },
        select: {
          id: true,
          title: true,
          type: true,
          expiresAt: true,
          lifecycleState: true,
          supplierId: true,
          supplier: { select: { name: true } },
        },
        orderBy: { expiresAt: "asc" },
      }),
    { label: "evidence-expiring-query" },
  );
}

/**
 * Format days until expiry for display.
 */
export function formatDaysToExpiry(expiresAt: Date | null): string {
  if (!expiresAt) return "No expiry";
  const days = Math.ceil((expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (days < 0) return `Expired ${Math.abs(days)} days ago`;
  if (days === 0) return "Expires today";
  if (days === 1) return "Expires tomorrow";
  if (days <= 7) return `Expires in ${days} days`;
  if (days <= 30) return `Expires in ${Math.ceil(days / 7)} weeks`;
  return `Expires ${expiresAt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}`;
}

// ─── Lifecycle Summary ────────────────────────────────────────────────────

export type EvidenceLifecycleSummary = {
  total: number;
  active: number;
  expiring: number;   // within 30 days
  expired: number;
  retained: number;
  expiringSoon: number; // within 7 days
  healthScore: number; // 0-100 (higher = better evidence health)
};

/**
 * Compute a lifecycle health summary for a workspace's evidence.
 * Used for dashboard expiry radar widget.
 */
export async function getEvidenceLifecycleSummary(workspaceId: string): Promise<EvidenceLifecycleSummary> {
  const prisma = getPrisma();
  const now = new Date();
  const in7Days = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const [total, expired, retained, expiringSoon, expiringTotal] = await withDatabaseRetry(
    () =>
      prisma.$transaction([
        prisma.evidenceDocument.count({ where: { workspaceId } }),
        prisma.evidenceDocument.count({ where: { workspaceId, lifecycleState: "expired" } }),
        prisma.evidenceDocument.count({ where: { workspaceId, lifecycleState: "retained" } }),
        prisma.evidenceDocument.count({ where: { workspaceId, expiresAt: { gt: now, lte: in7Days } } }),
        prisma.evidenceDocument.count({ where: { workspaceId, expiresAt: { gt: now, lte: in30Days } } }),
      ]),
    { label: "evidence-lifecycle-summary" },
  );

  const active = total - expired - retained - expiringTotal;
  const healthScore = total === 0
    ? 100
    : Math.max(0, Math.round(100 - (expired / total) * 50 - (expiringTotal / total) * 20));

  return { total, active: Math.max(0, active), expiring: expiringTotal, expired, retained, expiringSoon, healthScore };
}

// ─── Reminder Scheduling ─────────────────────────────────────────────────

export type ExpiryReminderWindow = 30 | 7 | 1;

/**
 * Get documents that need expiry reminder emails sent.
 * Returns documents at the 30/7/1-day warning thresholds that haven't had a reminder sent yet.
 */
export async function getDocumentsForReminderEmail(
  workspaceId: string,
  window: ExpiryReminderWindow,
): Promise<Array<{
  id: string;
  title: string;
  type: string;
  expiresAt: Date | null;
  supplierId: string | null;
  supplier: { name: string } | null;
}>> {
  const prisma = getPrisma();
  // Target: docs expiring within [window-1, window] days
  const lower = new Date(Date.now() + (window - 1) * 24 * 60 * 60 * 1000);
  const upper = new Date(Date.now() + window * 24 * 60 * 60 * 1000);

  return withDatabaseRetry(
    () =>
      prisma.evidenceDocument.findMany({
        where: {
          workspaceId,
          expiresAt: { gt: lower, lte: upper },
          lifecycleState: { in: ["active", "expiring"] },
        },
        select: {
          id: true,
          title: true,
          type: true,
          expiresAt: true,
          supplierId: true,
          supplier: { select: { name: true } },
        },
        orderBy: { expiresAt: "asc" },
      }),
    { label: `evidence-reminder-${window}d` },
  );
}

/**
 * Check whether a workspace has any expiry events warranting immediate notification.
 * Returns true if any documents expired TODAY (useful for daily digest).
 */
export async function hasNewExpiriesToday(workspaceId: string): Promise<boolean> {
  const prisma = getPrisma();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  const count = await withDatabaseRetry(
    () =>
      prisma.evidenceDocument.count({
        where: { workspaceId, expiresAt: { gte: startOfDay, lte: endOfDay } },
      }),
    { label: "evidence-expiries-today" },
  );

  return count > 0;
}

// ─── Duplicate Detection ─────────────────────────────────────────────────

type SupplierDuplicateCandidate = {
  name: string;
  country: string;
  commodity: string;
};

const SUPPLIER_ENTITY_SUFFIXES = new Set([
  "co",
  "company",
  "corp",
  "corporation",
  "estate",
  "estates",
  "farm",
  "farms",
  "inc",
  "limited",
  "llc",
  "ltd",
  "plc",
  "private",
  "pvt",
  "supplier",
]);

function supplierNameTokens(name: string) {
  return name
    .toLowerCase()
    .replace(/&/g, " and ")
    .match(/[a-z0-9]+/g) ?? [];
}

function supplierDistinctNumberTokens(tokens: string[]) {
  return new Set(
    tokens.filter((token) => /^\d+$/.test(token) && token.length <= 3),
  );
}

function supplierComparableTokens(name: string) {
  return supplierNameTokens(name)
    .filter((token) => !/^\d{4,}$/.test(token))
    .map((token) => {
      if (token === "pvt") return "private";
      if (token === "ltd") return "limited";
      return token;
    })
    .filter((token) => !SUPPLIER_ENTITY_SUFFIXES.has(token));
}

function jaccardSimilarity(a: string[], b: string[]) {
  const aSet = new Set(a);
  const bSet = new Set(b);
  const union = new Set([...aSet, ...bSet]).size;
  if (union === 0) return 0;
  const intersection = [...aSet].filter((token) => bSet.has(token)).length;
  return intersection / union;
}

export function scoreSupplierDuplicateCandidate(
  candidate: SupplierDuplicateCandidate,
  existing: SupplierDuplicateCandidate,
) {
  if (candidate.country !== existing.country || candidate.commodity !== existing.commodity) return 0;

  const candidateTokens = supplierNameTokens(candidate.name);
  const existingTokens = supplierNameTokens(existing.name);
  const candidateNumbers = supplierDistinctNumberTokens(candidateTokens);
  const existingNumbers = supplierDistinctNumberTokens(existingTokens);
  const hasConflictingShortNumbers =
    candidateNumbers.size > 0 &&
    existingNumbers.size > 0 &&
    [...candidateNumbers].some((token) => !existingNumbers.has(token)) &&
    [...existingNumbers].some((token) => !candidateNumbers.has(token));

  if (hasConflictingShortNumbers) return 0.3;

  const candidateComparable = supplierComparableTokens(candidate.name);
  const existingComparable = supplierComparableTokens(existing.name);
  const nameSimilarity = jaccardSimilarity(candidateComparable, existingComparable);
  const score = nameSimilarity * 0.8 + 0.2;
  return Math.min(1, Math.round(score * 100) / 100);
}

/**
 * Check if a supplier with similar name/country/commodity already exists.
 * Used for smart duplicate detection on supplier add (delight feature 11.8).
 * Returns suppliers with similarity ≥ 0.6.
 */
export async function findPotentialDuplicateSuppliers(
  workspaceId: string,
  params: { name: string; country: string; commodity: string },
): Promise<Array<{ id: string; name: string; country: string; commodity: string; similarity: number }>> {
  const prisma = getPrisma();
  const { name, country, commodity } = params;

  const existing = await withDatabaseRetry(
    () =>
      prisma.supplier.findMany({
        where: { workspaceId },
        select: { id: true, name: true, country: true, commodity: true },
      }),
    { label: "duplicate-supplier-scan" },
  );

  return existing
    .map((s) => {
      const similarity = scoreSupplierDuplicateCandidate(
        { name, country, commodity },
        { name: s.name, country: s.country, commodity: s.commodity },
      );
      return { id: s.id, name: s.name, country: s.country, commodity: s.commodity, similarity };
    })
    .filter((s) => s.similarity >= 0.6)
    .sort((a, b) => b.similarity - a.similarity);
}
