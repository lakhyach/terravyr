/**
 * Cron: Evidence Lifecycle Management
 * Runs daily to:
 * 1. Update lifecycle states for all evidence documents (active/expiring/expired)
 * 2. Send expiry reminder emails (30/7/1-day notices)
 * 3. Create WorkspaceAlerts for expiring/expired evidence
 *
 * Authorization: Bearer token from CRON_SECRET env variable.
 */

import { NextRequest, NextResponse } from "next/server";
import { syncEvidenceLifecycleStates, getExpiringDocuments } from "@/lib/evidence-lifecycle";
import { sendExpiryReminders } from "@/lib/evidence-expiry-email";
import { getPrisma } from "@/lib/db";
import { isCronAuthorized } from "@/lib/cron-auth";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const prisma = getPrisma();
  const results: Record<string, unknown> = {};

  // Step 1: Sync lifecycle states for all workspaces
  try {
    const workspaces = await prisma.workspace.findMany({ select: { id: true } });
    let totalUpdated = 0;

    for (const ws of workspaces) {
      const result = await syncEvidenceLifecycleStates(ws.id);
      totalUpdated += result.updated;
    }
    results.lifecycleSync = { updated: totalUpdated, workspaces: workspaces.length };
    logger.info(results.lifecycleSync, "Evidence lifecycle sync complete");
  } catch (err) {
    logger.error({ err }, "Evidence lifecycle sync failed");
    results.lifecycleSync = { error: String(err) };
  }

  // Step 2: Create WorkspaceAlerts for expiring documents
  try {
    const workspaces = await prisma.workspace.findMany({ select: { id: true } });
    let alertsCreated = 0;

    for (const ws of workspaces) {
      // 7-day expiry alerts
      const expiring7d = await getExpiringDocuments(ws.id, 7);
      for (const doc of expiring7d) {
        // Avoid duplicate alerts — check if one already exists for this doc
        const existing = await prisma.workspaceAlert.findFirst({
          where: {
            workspaceId: ws.id,
            entityId: doc.id,
            type: "evidence_expiry",
            createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
          },
        });
        if (!existing) {
          await prisma.workspaceAlert.create({
            data: {
              workspaceId: ws.id,
              type: "evidence_expiry",
              severity: "medium",
              title: `Evidence expiring soon: ${doc.type ?? "Document"}`,
              body: `Document "${doc.title ?? doc.id}" expires within 7 days. Renew to maintain compliance readiness.`,
              entityId: doc.id,
              entityType: "evidence",
            },
          });
          alertsCreated++;
        }
      }

      // Expired document alerts
      const expired = await prisma.evidenceDocument.findMany({
        where: {
          workspaceId: ws.id,
          expiresAt: { lt: new Date() },
          lifecycleState: { not: "retained" },
        },
        take: 10,
      });
      for (const doc of expired) {
        const existing = await prisma.workspaceAlert.findFirst({
          where: {
            workspaceId: ws.id,
            entityId: doc.id,
            type: "evidence_expiry",
            createdAt: { gte: new Date(Date.now() - 48 * 60 * 60 * 1000) },
          },
        });
        if (!existing) {
          await prisma.workspaceAlert.create({
            data: {
              workspaceId: ws.id,
              type: "evidence_expiry",
              severity: "critical",
              title: `Evidence expired: ${doc.type ?? "Document"}`,
              body: `Document "${doc.title ?? doc.id}" has expired and may reduce your compliance readiness score.`,
              entityId: doc.id,
              entityType: "evidence",
            },
          });
          alertsCreated++;
        }
      }
    }
    results.alertsCreated = alertsCreated;
  } catch (err) {
    logger.error({ err }, "Evidence alert creation failed");
    results.alertsError = String(err);
  }

  // Step 3: Send expiry reminder emails
  try {
    const emailResults = await sendExpiryReminders();
    results.emailReminders = emailResults;
    logger.info(emailResults, "Evidence expiry emails sent");
  } catch (err) {
    logger.error({ err }, "Evidence expiry email send failed");
    results.emailError = String(err);
  }

  return NextResponse.json({ message: "Evidence lifecycle cron complete", ...results });
}

export async function GET(req: NextRequest) {
  return POST(req);
}
