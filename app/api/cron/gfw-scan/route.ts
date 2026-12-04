/**
 * Cron: GFW Deforestation Scan
 * Scans all plots with no recent GFW check (7+ days) for deforestation risk.
 * Called by cron scheduler (Vercel Cron / Render Cron / external).
 *
 * Authorization: Bearer token from CRON_SECRET env variable.
 * Rate: Daily (recommended) or weekly.
 */

import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { batchScanPlotsForGfwRisk, isSignificantRiskChange } from "@/lib/gfw-api";
import { isCronAuthorized } from "@/lib/cron-auth";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const prisma = getPrisma();
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  // Find plots needing a GFW check (never checked or checked 7+ days ago)
  const plots = await prisma.plot.findMany({
    where: {
      OR: [
        { gfwLastChecked: null },
        { gfwLastChecked: { lt: sevenDaysAgo } },
      ],
    },
    select: {
      id: true,
      workspaceId: true,
      latitude: true,
      longitude: true,
      gfwRiskScore: true,
      gfwAlertActive: true,
      crop: true,
      supplier: { select: { country: true } },
    },
    take: 200, // Process max 200 plots per run to stay within timeout
    orderBy: { gfwLastChecked: "asc" }, // Oldest first
  });

  if (plots.length === 0) {
    return NextResponse.json({ message: "No plots need GFW scan", scanned: 0 });
  }

  logger.info({ plotCount: plots.length }, "Starting GFW batch scan");

  const results = await batchScanPlotsForGfwRisk(
    plots.map((p) => ({ id: p.id, latitude: p.latitude, longitude: p.longitude, crop: p.crop, country: p.supplier?.country })),
  );

  let updated = 0;
  let alertsCreated = 0;
  let errors = 0;

  for (const result of results) {
    const plot = plots.find((p) => p.id === result.plotId);
    if (!plot) continue;

    try {
      // Update plot with GFW data
      await prisma.plot.update({
        where: { id: result.plotId },
        data: {
          gfwRiskScore: result.riskScore,
          gfwLastChecked: result.checkedAt,
          gfwAlertActive: result.alertActive,
          gfwAlertDate: result.alertDate,
          gfwAlertType: result.alertType,
        },
      });
      updated++;

      // Create workspace alert if significant risk change
      const previousRisk = plot.gfwRiskScore ?? 0;
      if (isSignificantRiskChange(previousRisk, result.riskScore) || result.alertActive) {
        await prisma.workspaceAlert.create({
          data: {
            workspaceId: plot.workspaceId,
            type: "deforestation_risk",
            severity: result.riskScore >= 70 ? "critical" : "high",
            title: `Deforestation alert: Plot ${result.plotId.slice(-6).toUpperCase()}`,
            body: result.alertActive
              ? `Active ${result.alertType ?? "deforestation"} alert detected for this plot. Risk score: ${result.riskScore}/100.`
              : `Risk score changed from ${Math.round(previousRisk)} to ${Math.round(result.riskScore)}.`,
            entityId: result.plotId,
            entityType: "plot",
          },
        });
        alertsCreated++;
      }
    } catch (err) {
      logger.warn({ err, plotId: result.plotId }, "GFW scan update failed for plot");
      errors++;
    }
  }

  logger.info({ updated, alertsCreated, errors }, "GFW batch scan complete");

  return NextResponse.json({
    message: "GFW scan complete",
    scanned: plots.length,
    updated,
    alertsCreated,
    errors,
  });
}

export async function GET(req: NextRequest) {
  // Allow GET for easy cron trigger (some cron services send GET)
  return POST(req);
}
