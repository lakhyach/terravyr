import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { assertEntitlement, EntitlementError } from "@/lib/entitlements";
import { InfrastructureError } from "@/lib/env";
import { entitlementJson, infrastructureJson, jsonError } from "@/lib/http";
import { assertPublicHttpsUrl } from "@/lib/network-security";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { encryptSecret } from "@/lib/secret-vault";
import { hasWorkspaceRole, requireUser } from "@/lib/session";

const webhookSchema = z.object({
  url: z.string().url().refine((value) => value.startsWith("https://"), "Webhook URL must use HTTPS."),
  events: z.array(z.string()).default(["evidence.extracted", "report.exported"]),
});

export async function GET() {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["admin"])) return jsonError("Admin access is required.", 403);
    const prisma = getPrisma();
    const webhooks = await prisma.webhookEndpoint.findMany({
      where: { workspaceId: user.workspaceId },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      webhooks: webhooks.map((webhook) => ({
        id: webhook.id,
        url: webhook.url,
        events: webhook.events,
        status: webhook.status,
        lastDelivery: webhook.lastDeliveryAt ? webhook.lastDeliveryAt.toISOString() : "Never",
      })),
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    throw error;
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["admin"])) return jsonError("Admin access is required.", 403);
    await enforceRateLimit(`dev:webhooks:${user.workspaceId}`, 10, 60);
    const parsed = webhookSchema.safeParse(await request.json());

    if (!parsed.success) {
      return jsonError("Webhook endpoint must be a valid HTTPS URL.", 422);
    }
    await assertEntitlement(user.workspaceId, "webhook");
    await assertPublicHttpsUrl(parsed.data.url, "Webhook endpoint");

    const secret = `whsec_${crypto.randomUUID().replaceAll("-", "")}${crypto.randomUUID().replaceAll("-", "")}`;
    const secretHash = await sha256(secret);
    const secretEncrypted = await encryptSecret(secret);
    const prisma = getPrisma();
    const webhookId = crypto.randomUUID();
    const [webhook] = await withDatabaseRetry(() =>
      prisma.$transaction([
        prisma.webhookEndpoint.create({
          data: {
            id: webhookId,
            workspaceId: user.workspaceId,
            url: parsed.data.url,
            events: parsed.data.events,
            secretHash,
            secretEncrypted,
            status: "pending_verification",
          },
        }),
        prisma.auditLog.create({
          data: {
            workspaceId: user.workspaceId,
            userId: user.id,
            action: "webhook.created",
            entity: "webhook_endpoint",
            metadata: {
              target: parsed.data.url,
              webhookId,
            },
          },
        }),
      ]),
      { label: "webhook-create" },
    );

    return NextResponse.json({
      secret,
      webhook: {
        id: webhook.id,
        url: webhook.url,
        events: webhook.events,
        status: "Pending verification",
        lastDelivery: "Never",
      },
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    if (error instanceof EntitlementError) return entitlementJson(error);
    console.error(error);
    return NextResponse.json({ error: "Webhook creation failed." }, { status: 500 });
  }
}

async function sha256(value: string) {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
