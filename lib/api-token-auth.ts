import { NextRequest, NextResponse } from "next/server";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { assertEntitlement, EntitlementError } from "@/lib/entitlements";
import { entitlementJson, jsonError } from "@/lib/http";

export type ApiTokenContext = {
  workspaceId: string;
  tokenId: string;
  prefix: string;
  scopes: string[];
};

type ApiTokenAuthResult =
  | {
      ok: true;
      context: ApiTokenContext;
    }
  | {
      ok: false;
      response: NextResponse;
    };

export async function authenticateApiToken(
  request: NextRequest,
  requiredScopes: string[],
): Promise<ApiTokenAuthResult> {
  const token = bearerToken(request);

  if (!token) {
    return {
      ok: false,
      response: jsonError("A Bearer API token is required.", 401),
    };
  }

  const prisma = getPrisma();
  const hashedKey = await sha256(token);
  const apiKey = await withDatabaseRetry(
    () =>
      prisma.apiKey.findFirst({
        where: { hashedKey },
        select: {
          id: true,
          workspaceId: true,
          prefix: true,
          scopes: true,
          expiresAt: true,
          revokedAt: true,
        },
      }),
    { label: "api-token-lookup" },
  );

  if (!apiKey) {
    return {
      ok: false,
      response: jsonError("The supplied API token is invalid.", 401),
    };
  }

  if (apiKey.revokedAt) {
    return {
      ok: false,
      response: jsonError("The supplied API token has been revoked.", 401),
    };
  }

  if (apiKey.expiresAt && apiKey.expiresAt < new Date()) {
    return {
      ok: false,
      response: jsonError("The supplied API token has expired.", 401),
    };
  }

  const missingScopes = requiredScopes.filter((scope) => !apiKey.scopes.includes(scope));
  if (missingScopes.length) {
    return {
      ok: false,
      response: jsonError("The supplied API token does not include the required scope.", 403, {
        requiredScopes,
        missingScopes,
      }),
    };
  }

  try {
    await assertEntitlement(apiKey.workspaceId, "api_call");
  } catch (error) {
    if (error instanceof EntitlementError) {
      return {
        ok: false,
        response: entitlementJson(error),
      };
    }

    throw error;
  }

  await withDatabaseRetry(
    () =>
      prisma.$transaction([
        prisma.apiKey.update({
          where: { id: apiKey.id },
          data: { lastUsedAt: new Date() },
        }),
        prisma.usageEvent.create({
          data: {
            workspaceId: apiKey.workspaceId,
            category: "api_call",
            units: 1,
            metadata: {
              tokenId: apiKey.id,
              scopes: requiredScopes,
            },
          },
        }),
      ]),
    { label: "api-token-meter" },
  );

  return {
    ok: true,
    context: {
      workspaceId: apiKey.workspaceId,
      tokenId: apiKey.id,
      prefix: apiKey.prefix,
      scopes: apiKey.scopes,
    },
  };
}

function bearerToken(request: NextRequest) {
  const header = request.headers.get("authorization");
  const match = header?.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

async function sha256(value: string) {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
