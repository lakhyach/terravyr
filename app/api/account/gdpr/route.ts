import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { hasWorkspaceRole, requireUser } from "@/lib/session";

export const runtime = "nodejs";

const gdprDeleteSchema = z.object({ confirm: z.literal("DELETE") });

/**
 * Hard cap on rows per collection in a GDPR export.
 *
 * These queries were previously unbounded, so a workspace with a large audit
 * log or supplier base would serialise the entire table into a single JSON
 * response and exhaust memory. The cap keeps the endpoint bounded; when a
 * collection is truncated the response says so explicitly rather than silently
 * returning a partial export, which would itself be a compliance problem.
 */
const EXPORT_ROW_LIMIT = 5000;

export async function GET() {
  try {
    const user = await requireUser();
    // Exporting an entire workspace is expensive; throttle it per user.
    await enforceRateLimit(`account:gdpr-export:${user.id}`, 3, 3600);

    const prisma = getPrisma();
    const take = EXPORT_ROW_LIMIT;
    const scope = { workspaceId: user.workspaceId };

    const [workspace, membership, suppliers, plots, documents, reports, audit, apiKeys, webhooks, notifications, invites, lifecycleEvents, sessionCount] = await Promise.all([
      prisma.workspace.findUnique({ where: { id: user.workspaceId }, select: { id: true, name: true, region: true, primaryCrop: true, retentionPolicy: true } }),
      prisma.membership.findMany({ where: scope, take, include: { user: { select: { id: true, email: true, name: true } } } }),
      prisma.supplier.findMany({ where: scope, take, orderBy: { createdAt: "desc" } }),
      prisma.plot.findMany({ where: scope, take, orderBy: { createdAt: "desc" } }),
      prisma.evidenceDocument.findMany({ where: scope, take, orderBy: { createdAt: "desc" } }),
      prisma.report.findMany({ where: scope, take, orderBy: { createdAt: "desc" } }),
      prisma.auditLog.findMany({ where: scope, take, orderBy: { createdAt: "desc" } }),
      prisma.apiKey.findMany({ where: scope, take }),
      prisma.webhookEndpoint.findMany({ where: scope, take }),
      prisma.notification.findMany({ where: scope, take, orderBy: { createdAt: "desc" } }),
      prisma.invite.findMany({ where: scope, take }),
      prisma.customerLifecycleEvent.findMany({ where: scope, take, orderBy: { createdAt: "desc" } }),
      // Only the count is returned, so never load the session rows themselves.
      prisma.session.count({ where: { user: { memberships: { some: scope } } } }),
    ]);

    const collections = { membership, suppliers, plots, documents, reports, audit, webhooks, notifications, invites, lifecycleEvents };
    const truncated = Object.entries(collections)
      .filter(([, rows]) => Array.isArray(rows) && rows.length >= EXPORT_ROW_LIMIT)
      .map(([name]) => name);

    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      rowLimit: EXPORT_ROW_LIMIT,
      // Non-empty when a collection hit the cap, so the recipient knows the
      // export is partial and can request the remainder through support.
      truncatedCollections: truncated,
      workspace,
      membership,
      suppliers,
      plots,
      documents,
      reports,
      audit,
      apiKeys: apiKeys.map((k) => ({ id: k.id, name: k.name, prefix: k.prefix, scopes: k.scopes, createdAt: k.createdAt })),
      webhooks,
      notifications,
      invites,
      lifecycleEvents,
      sessions: sessionCount,
    });
  } catch (error) {
    if (error instanceof RateLimitError) {
      return jsonError("Too many export requests. Try again later.", 429);
    }
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return jsonError("GDPR export failed.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    // Scheduling deletion is destructive and workspace-wide, so it is
    // admin-only and throttled. Previously any member could trigger it.
    if (!hasWorkspaceRole(user, ["admin"])) {
      return jsonError("Admin access is required to schedule account deletion.", 403);
    }
    await enforceRateLimit(`account:gdpr-delete:${user.id}`, 3, 3600);

    const body = await request.json().catch(() => ({}));
    const parsed = gdprDeleteSchema.safeParse(body);
    if (!parsed.success) return jsonError("Confirmation required. Send { confirm: 'DELETE' }.", 400);

    const prisma = getPrisma();
    const scheduledFor = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    // The deletion record and its audit trail must both exist or neither: an
    // untracked deletion is a compliance failure.
    await prisma.$transaction([
      prisma.accountDeletion.upsert({
        where: { userId: user.id },
        create: { userId: user.id, workspaceId: user.workspaceId, status: "scheduled", scheduledFor },
        update: { status: "scheduled", scheduledFor },
      }),
      prisma.auditLog.create({
        data: {
          workspaceId: user.workspaceId,
          userId: user.id,
          action: "gdpr.account_deletion.scheduled",
          entity: "user",
          metadata: { scheduledFor },
        },
      }),
    ]);

    return NextResponse.json({ status: "scheduled", scheduledFor: scheduledFor.toISOString() });
  } catch (error) {
    if (error instanceof RateLimitError) {
      return jsonError("Too many deletion requests. Try again later.", 429);
    }
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return jsonError("Account deletion scheduling failed.", 500);
  }
}
