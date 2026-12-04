import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";
import { generateExecutiveNarrative } from "@/lib/ai-workflow";
import { getRedisConnection } from "@/lib/queue";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson } from "@/lib/http";
import { entitlementJson } from "@/lib/http";
import { assertEntitlement, EntitlementError, meterUsage } from "@/lib/entitlements";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";

export const runtime = "nodejs";

/**
 * GET /api/ai/compliance-story
 * Returns an AI-generated weekly compliance narrative for the dashboard.
 * Cached in Redis for 7 days per workspace to avoid redundant AI calls.
 */
export async function GET() {
  try {
    const user = await requireUser();
    await enforceRateLimit(`compliance-story:${user.workspaceId}`, 10, 60);
    const cacheKey = `compliance_story:${user.workspaceId}`;
    const TTL = 7 * 24 * 60 * 60; // 7 days

    // Try Redis cache first
    let cached: string | null = null;
    try {
      const redis = getRedisConnection();
      cached = await redis.get(cacheKey);
    } catch {
      // Redis unavailable — generate fresh
    }

    if (cached) {
      return NextResponse.json(JSON.parse(cached));
    }

    const data = await getWorkspaceData(user.workspaceId);
    await assertEntitlement(user.workspaceId, "ai_credit", 5);
    const narrative = await generateExecutiveNarrative(data);
    await meterUsage(user.workspaceId, "ai_credit", 5, { feature: "compliance_story" });

    // Cache the result
    try {
      const redis = getRedisConnection();
      await redis.setex(cacheKey, TTL, JSON.stringify(narrative));
    } catch {
      // Redis unavailable — don't cache
    }

    return NextResponse.json(narrative);
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    if (error instanceof EntitlementError) return entitlementJson(error);
    if (error instanceof RateLimitError) return NextResponse.json({ error: "Too many requests." }, { status: 429, headers: { "Retry-After": String(error.retryAfterSeconds) } });
    throw error;
  }
}
