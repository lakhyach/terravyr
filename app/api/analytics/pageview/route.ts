import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { trackServerEvent } from "@/lib/analytics";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";

const schema = z.object({
  path: z.string().trim().min(1).max(300),
  surface: z.string().trim().min(1).max(80),
  referrer: z.string().trim().max(500).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    await enforceRateLimit(`analytics:${ip}`, 60, 60); // 60 pageviews per minute per IP

    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return jsonError("Invalid analytics event.", 422);

    const distinctId = request.cookies.get("terravyr_visitor")?.value || request.headers.get("x-forwarded-for") || "anonymous";
    const metadata = {
      ...parsed.data,
      userAgent: request.headers.get("user-agent"),
      ipHashSource: request.headers.get("x-forwarded-for") ? "forwarded_for" : "anonymous",
    };

    await getPrisma().customerLifecycleEvent.create({
      data: {
        event: "public.page_viewed",
        metadata,
      },
    });
    await trackServerEvent({
      event: "public_page_viewed",
      distinctId,
      properties: metadata,
    });

    const response = NextResponse.json({ ok: true }, { status: 202 });
    if (!request.cookies.get("terravyr_visitor")) {
      response.cookies.set("terravyr_visitor", crypto.randomUUID(), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 60 * 60 * 24 * 365,
        path: "/",
      });
    }
    return response;
  } catch (error) {
    if (error instanceof RateLimitError) {
      // Beacons are fire-and-forget, but an abusive client still needs a real
      // 429 + Retry-After so it backs off instead of hammering the endpoint.
      const response = jsonError("Too many analytics events.", 429);
      response.headers.set("Retry-After", String(error.retryAfterSeconds));
      return response;
    }
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    return NextResponse.json({ ok: false }, { status: 202 });
  }
}
