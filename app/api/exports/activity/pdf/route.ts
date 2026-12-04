/**
 * Activity Report PDF Export
 * Professional branded PDF of workspace activity history.
 */

import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson } from "@/lib/http";
import {
  TerravyrPDF,
  docRef,
  formatDate,
  formatDateTime,
  humanizeAction,
  pdfFilename,
  pdfResponse,
  verificationHash,
} from "@/lib/report-pdf";
import { requireUser } from "@/lib/session";
import { enforceExportEntitlement } from "@/lib/export-auth";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireUser();
    const entitlementResponse = await enforceExportEntitlement(user.workspaceId);
    if (entitlementResponse) return entitlementResponse;
    const prisma = getPrisma();
    const now = new Date();
    const ref = docRef("ACT", user.workspaceId);

    const logs = await prisma.auditLog.findMany({
      where: { workspaceId: user.workspaceId },
      include: { user: { select: { email: true, name: true } } },
      orderBy: { createdAt: "desc" },
      take: 500,
    });

    const pdf = new TerravyrPDF({
      title: "Activity Report",
      subtitle: `${user.workspaceName} — Workspace Activity History`,
      workspaceName: user.workspaceName,
      classification: "Confidential",
      docRef: ref,
      generatedAt: now,
    });

    pdf.addCoverPage();

    // ── SECTION 01: Overview ─────────────────────────────────────────────
    pdf.addPage();
    pdf.sectionBanner("01", "Activity Overview",
      `${logs.length} workspace events · generated ${formatDate(now)}`);

    pdf.sectionKpi([
      { label: "Total Events",   value: logs.length,    sub: "All recorded events" },
      { label: "Unique Actors",  value: new Set(logs.map((l) => l.user?.email)).size,
        sub: "Users and system actors" },
      { label: "Report Period",  value: "All time",     sub: "Complete workspace history" },
    ]);

    pdf.spacer(12);

    if (logs.length === 0) {
      pdf.alertBox("No activity has been recorded in this workspace yet.", "info");
    } else {
      // Group events by category for the vertical bar chart
      const byCat: Record<string, number> = {};
      for (const log of logs) {
        const cat = log.entity
          ? log.entity.charAt(0).toUpperCase() + log.entity.slice(1).replace(/_/g, " ")
          : "System";
        byCat[cat] = (byCat[cat] ?? 0) + 1;
      }
      const topCats = Object.entries(byCat)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 7);

      if (topCats.length > 1) {
        const AREA_COLORS: Record<string, string> = {
          "Supplier":   "#166534",
          "Plot":       "#15803d",
          "Document":   "#16a34a",
          "Evidence":   "#22c55e",
          "Report":     "#4ade80",
          "User":       "#86efac",
          "System":     "#a1a1aa",
        };
        pdf.verticalBarChart(
          topCats.map(([label, value]) => ({
            label,
            value,
            color: AREA_COLORS[label] ?? "#14532d",
          })),
          { title: "Activity Volume by Area", height: 90 },
        );
        pdf.spacer(6);

        pdf.horizontalBarChart(
          topCats.map(([label, value]) => ({ label, value })),
          { title: "Activity Distribution (horizontal view)" },
        );
        pdf.spacer(8);
      }

      // ── SECTION 02: Full Activity Log ────────────────────────────────
      pdf.checkPageBreak(80);
      pdf.sectionBanner("02", "Activity Log",
        `${logs.length} events · most recent first`);
      pdf.table(
        ["Date & Time", "Event", "Performed By", "Area"],
        logs.map((log) => [
          formatDateTime(log.createdAt),
          humanizeAction(log.action),
          log.user?.name ? `${log.user.name} (${log.user.email})` : (log.user?.email ?? "System"),
          log.entity
            ? log.entity.charAt(0).toUpperCase() + log.entity.slice(1).replace(/_/g, " ")
            : "System",
        ]),
        { colWidths: [100, 175, 130, 94] },
      );
    }

    pdf.checkPageBreak(140);
    pdf.sectionHeading("Document Authenticity");
    pdf.spacer(8);
    pdf.authenticityBlock(verificationHash(ref + logs.length));

    const buffer = await pdf.build();
    return pdfResponse(pdfFilename("activity-report"), buffer);
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return new Response("Activity report export failed.", { status: 500 });
  }
}
