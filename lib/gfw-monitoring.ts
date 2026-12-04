/**
 * GFW (Global Forest Watch) Background Monitoring Job
 *
 * Runs periodic checks of all workspace plots against the GFW deforestation API.
 * Creates WorkspaceAlerts for new deforestation events.
 *
 * Trigger: cron job (daily) or POST /api/jobs/gfw-scan (manual)
 */

import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { fetchGfwRisk } from "@/lib/gfw-api";
import { notifyWorkspaceSlack, buildDeforestationAlertNotification } from "@/lib/slack-notifications";

export type GfwScanResult = {
  plotsScanned: number;
  alertsCreated: number;
  plotsUpdated: number;
  errors: number;
};

/**
 * Scan all plots in a workspace (or all workspaces) for GFW deforestation alerts.
 * Updates plot risk scores and creates WorkspaceAlert records.
 */
export async function runGfwScan(workspaceId?: string): Promise<GfwScanResult> {
  const prisma = getPrisma();
  let plotsScanned = 0;
  let alertsCreated = 0;
  let plotsUpdated = 0;
  let errors = 0;

  // Fetch plots with coordinates (paginated)
  const plots = await withDatabaseRetry(
    () =>
      prisma.plot.findMany({
        where: {
          ...(workspaceId ? { workspaceId } : {}),
          latitude: { not: 0 },
          longitude: { not: 0 },
          // Only re-scan plots not checked in last 7 days
          OR: [
            { gfwLastChecked: null },
            { gfwLastChecked: { lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
          ],
        },
        select: {
          id: true,
          workspaceId: true,
          supplierId: true,
          latitude: true,
          longitude: true,
          crop: true,
          supplier: { select: { name: true, country: true } },
          workspace: { select: { id: true } },
        },
        take: 500,
      }),
    { label: "gfw-scan-plots" },
  );

  for (const plot of plots) {
    plotsScanned++;

    try {
      const gfwData = await fetchGfwRisk({
        latitude: plot.latitude,
        longitude: plot.longitude,
        commodity: plot.crop ?? "Unknown",
        country: plot.supplier?.country ?? "Unknown",
      });

      const hadAlert = Boolean(gfwData.alertActive);
      const riskScore = gfwData.riskScore;

      // Update plot with new risk data
      await prisma.plot.update({
        where: { id: plot.id },
        data: {
          gfwRiskScore: riskScore,
          gfwLastChecked: new Date(),
          gfwAlertActive: hadAlert,
          gfwAlertDate: hadAlert ? new Date() : undefined,
          gfwAlertType: hadAlert ? gfwData.alertType ?? "deforestation" : null,
          updatedAt: new Date(),
        },
      });
      plotsUpdated++;

      // Create WorkspaceAlert if new high-risk deforestation detected
      if (hadAlert && riskScore > 60) {
        const label = plot.supplier?.name
          ? `${plot.supplier.name} plot (${plot.crop ?? "unknown crop"})`
          : plot.id;
        const existingAlert = await prisma.workspaceAlert.findFirst({
          where: {
            workspaceId: plot.workspaceId,
            entityType: "plot",
            entityId: plot.id,
            resolved: false,
            type: "deforestation_alert",
          },
        });

        if (!existingAlert) {
          await prisma.workspaceAlert.create({
            data: {
              workspaceId: plot.workspaceId,
              type: "deforestation_alert",
              severity: riskScore > 80 ? "critical" : "high",
              title: `Deforestation alert: ${label}`,
              body: `GFW detected ${gfwData.alertType ?? "deforestation"} activity near ${label} ` +
                    `from supplier ${plot.supplier?.name ?? "Unknown"} (risk score: ${Math.round(riskScore)}/100).`,
              entityType: "plot",
              entityId: plot.id,
              resolved: false,
            },
          });
          alertsCreated++;

          // Send Slack notification (if SLACK_WEBHOOK_URL env configured)
          if (process.env.SLACK_WEBHOOK_URL) {
            await notifyWorkspaceSlack({
              workspaceSlackWebhook: process.env.SLACK_WEBHOOK_URL,
              notification: buildDeforestationAlertNotification({
                plotId: plot.id,
                supplierName: plot.supplier?.name ?? "Unknown",
                alertType: gfwData.alertType ?? "deforestation",
                country: plot.supplier?.country ?? "Unknown",
              }),
            });
          }
        }
      }
    } catch {
      errors++;
    }

    // Throttle to avoid API rate limits
    await new Promise(r => setTimeout(r, 200));
  }

  return { plotsScanned, alertsCreated, plotsUpdated, errors };
}
