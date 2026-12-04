import { NextRequest, NextResponse } from "next/server";
import {
  isHoneypotSubmission,
  publicRequestMetadata,
  supportRequestSchema,
} from "@/lib/customer-lifecycle";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { trackServerEvent } from "@/lib/analytics";
import { sendLoggedEmail } from "@/lib/lifecycle-email";

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    await enforceRateLimit(`support:${ip}`, 5, 60); // 5 support requests per minute per IP

    const parsed = supportRequestSchema.safeParse(await request.json());

    if (!parsed.success) {
      return jsonError("Support request details are incomplete.", 422, parsed.error.flatten().fieldErrors);
    }

    if (isHoneypotSubmission(parsed.data)) {
      return NextResponse.json({ ok: true }, { status: 202 });
    }

    const prisma = getPrisma();
    const metadata = publicRequestMetadata(request, parsed.data);
    const supportRequest = await prisma.$transaction(async (tx) => {
      const lead = parsed.data.company
        ? await tx.marketingLead.upsert({
            where: { email: parsed.data.email },
            update: {
              name: parsed.data.name,
              company: parsed.data.company,
              role: parsed.data.role,
              intent: "support_request",
              source: parsed.data.source || "public_help",
              metadata,
            },
            create: {
              name: parsed.data.name,
              email: parsed.data.email,
              company: parsed.data.company,
              role: parsed.data.role,
              intent: "support_request",
              source: parsed.data.source || "public_help",
              metadata,
            },
          })
        : null;

      return tx.supportRequest.create({
        data: {
          leadId: lead?.id,
          name: parsed.data.name,
          email: parsed.data.email,
          company: parsed.data.company,
          category: parsed.data.category,
          severity: parsed.data.severity,
          subject: parsed.data.subject,
          message: parsed.data.message,
          source: parsed.data.source || "public_help",
          metadata,
        },
        select: {
          id: true,
          status: true,
          severity: true,
          createdAt: true,
        },
      });
    });

    await prisma.customerLifecycleEvent.create({
      data: {
        actorEmail: parsed.data.email,
        event: "support.requested",
        metadata: {
          supportRequestId: supportRequest.id,
          source: parsed.data.source || "public_help",
          category: parsed.data.category,
          severity: parsed.data.severity,
        },
      },
    });
    await trackServerEvent({
      event: "support_requested",
      distinctId: parsed.data.email,
      properties: {
        supportRequestId: supportRequest.id,
        category: parsed.data.category,
        severity: parsed.data.severity,
      },
    });
    const delivery = await sendLoggedEmail({
      message: {
        to: parsed.data.email,
        subject: "Terravyr support request received",
        text: "Terravyr received your support request. The team will route it by category and severity.",
      },
    });

    return NextResponse.json({ ok: true, supportRequest, emailDelivery: delivery.sent ? "sent" : "blocked" }, { status: 201 });
  } catch (error) {
    if (error instanceof RateLimitError) {
      const response = jsonError("Too many support requests. Try again shortly.", 429);
      response.headers.set("Retry-After", String(error.retryAfterSeconds));
      return response;
    }
    if (error instanceof SyntaxError) {
      return jsonError("Request body must be valid JSON.", 400);
    }
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    throw error;
  }
}
