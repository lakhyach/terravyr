import { NextRequest, NextResponse } from "next/server";
import {
  isHoneypotSubmission,
  leadCaptureSchema,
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
    await enforceRateLimit(`lead:${ip}`, 10, 60); // 10 leads per minute per IP

    const parsed = leadCaptureSchema.safeParse(await request.json());

    if (!parsed.success) {
      return jsonError("Lead details are incomplete.", 422, parsed.error.flatten().fieldErrors);
    }

    if (isHoneypotSubmission(parsed.data)) {
      return NextResponse.json({ ok: true }, { status: 202 });
    }

    const prisma = getPrisma();
    const metadata = publicRequestMetadata(request, parsed.data);
    const lead = await prisma.marketingLead.upsert({
      where: { email: parsed.data.email },
      update: {
        name: parsed.data.name,
        company: parsed.data.company,
        role: parsed.data.role,
        teamSize: parsed.data.teamSize,
        commodity: parsed.data.commodity,
        region: parsed.data.region,
        intent: parsed.data.intent || "lead_capture",
        source: parsed.data.source || "public_contact",
        notes: parsed.data.notes,
        metadata,
      },
      create: {
        name: parsed.data.name,
        email: parsed.data.email,
        company: parsed.data.company,
        role: parsed.data.role,
        teamSize: parsed.data.teamSize,
        commodity: parsed.data.commodity,
        region: parsed.data.region,
        intent: parsed.data.intent || "lead_capture",
        source: parsed.data.source || "public_contact",
        notes: parsed.data.notes,
        metadata,
      },
      select: {
        id: true,
        status: true,
        createdAt: true,
      },
    });

    await prisma.customerLifecycleEvent.create({
      data: {
        actorEmail: parsed.data.email,
        event: "lead.captured",
        metadata: { leadId: lead.id, source: parsed.data.source || "public_contact" },
      },
    });
    await trackServerEvent({
      event: "lead_captured",
      distinctId: parsed.data.email,
      properties: { leadId: lead.id, company: parsed.data.company, source: parsed.data.source || "public_contact" },
    });
    const delivery = await sendLoggedEmail({
      message: {
        to: parsed.data.email,
        subject: "Terravyr received your request",
        text: "Terravyr received your request. A climate-infrastructure specialist will follow up with next steps.",
      },
    });

    return NextResponse.json({ ok: true, lead, emailDelivery: delivery.sent ? "sent" : "blocked" }, { status: 201 });
  } catch (error) {
    if (error instanceof RateLimitError) {
      const response = jsonError("Too many submissions. Try again shortly.", 429);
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
