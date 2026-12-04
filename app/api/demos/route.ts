import { NextRequest, NextResponse } from "next/server";
import {
  demoRequestSchema,
  isHoneypotSubmission,
  optionalDate,
  publicRequestMetadata,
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
    await enforceRateLimit(`demo:${ip}`, 5, 60); // 5 demos per minute per IP

    const parsed = demoRequestSchema.safeParse(await request.json());

    if (!parsed.success) {
      return jsonError("Demo request details are incomplete.", 422, parsed.error.flatten().fieldErrors);
    }

    if (isHoneypotSubmission(parsed.data)) {
      return NextResponse.json({ ok: true }, { status: 202 });
    }

    const prisma = getPrisma();
    const metadata = publicRequestMetadata(request, parsed.data);
    const demo = await prisma.$transaction(async (tx) => {
      const lead = await tx.marketingLead.upsert({
        where: { email: parsed.data.email },
        update: {
          name: parsed.data.name,
          company: parsed.data.company,
          role: parsed.data.role,
          intent: "demo_request",
          source: parsed.data.source || "public_demo",
          metadata,
        },
        create: {
          name: parsed.data.name,
          email: parsed.data.email,
          company: parsed.data.company,
          role: parsed.data.role,
          intent: "demo_request",
          source: parsed.data.source || "public_demo",
          metadata,
        },
      });

      return tx.demoRequest.create({
        data: {
          leadId: lead.id,
          name: parsed.data.name,
          email: parsed.data.email,
          company: parsed.data.company,
          role: parsed.data.role,
          preferredDate: optionalDate(parsed.data.preferredDate),
          timezone: parsed.data.timezone,
          objective: parsed.data.objective,
          source: parsed.data.source || "public_demo",
          metadata,
        },
        select: {
          id: true,
          status: true,
          preferredDate: true,
          createdAt: true,
        },
      });
    });

    await prisma.customerLifecycleEvent.create({
      data: {
        actorEmail: parsed.data.email,
        event: "demo.requested",
        metadata: { demoId: demo.id, source: parsed.data.source || "public_demo" },
      },
    });
    await trackServerEvent({
      event: "demo_requested",
      distinctId: parsed.data.email,
      properties: { demoId: demo.id, company: parsed.data.company, source: parsed.data.source || "public_demo" },
    });
    const delivery = await sendLoggedEmail({
      message: {
        to: parsed.data.email,
        subject: "Terravyr demo request received",
        text: "Terravyr received your demo request. A founder-led product specialist will follow up with the next available implementation window.",
      },
    });

    return NextResponse.json({ ok: true, demo, emailDelivery: delivery.sent ? "sent" : "blocked" }, { status: 201 });
  } catch (error) {
    if (error instanceof RateLimitError) {
      const response = jsonError("Too many demo requests. Try again shortly.", 429);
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