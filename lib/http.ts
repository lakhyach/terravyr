import { NextResponse } from "next/server";
import { EntitlementError, entitlementErrorPayload } from "@/lib/entitlements";
import { InfrastructureError } from "@/lib/env";
import { logger } from "@/lib/logger";

export function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json({ error: message, details }, { status });
}

/**
 * Next.js implements `redirect()` and `notFound()` by throwing a special error
 * whose `digest` begins with NEXT_REDIRECT / NEXT_NOT_FOUND. Route handlers must
 * NOT swallow these in a catch block (doing so turns an auth redirect into a 500).
 * Call this at the top of a catch and re-throw control-flow errors so the
 * framework can complete the redirect / not-found.
 */
export function isNextControlFlowError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string" &&
    ((error as { digest: string }).digest.startsWith("NEXT_REDIRECT") ||
      (error as { digest: string }).digest === "NEXT_NOT_FOUND")
  );
}

/** Re-throws Next control-flow errors; otherwise returns false so callers continue. */
export function rethrowControlFlow(error: unknown): void {
  if (isNextControlFlowError(error)) throw error;
}

export function infrastructureJson(error: unknown) {
  if (error instanceof InfrastructureError) {
    const requestId = crypto.randomUUID();
    logger.error({ requestId, feature: error.feature, missing: error.missing }, "Infrastructure dependency missing");
    return NextResponse.json(
      {
        error: "A required infrastructure dependency is not configured.",
        feature: error.feature,
        requestId,
        ...(process.env.NODE_ENV === "development" ? { missing: error.missing } : {}),
      },
      { status: error.statusCode },
    );
  }

  throw error;
}

export function entitlementJson(error: unknown) {
  if (error instanceof EntitlementError) {
    return NextResponse.json(
      {
        error: error.message,
        details: entitlementErrorPayload(error),
      },
      { status: error.statusCode },
    );
  }

  throw error;
}
