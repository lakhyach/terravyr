/**
 * SCIM Bearer Token Authentication
 *
 * Implements enterprise IdP-facing SCIM token authentication for:
 * - Okta SCIM 2.0
 * - Azure AD SCIM 2.0
 * - Google Workspace SCIM
 * - OneLogin SCIM 2.0
 *
 * Tokens are generated with a workspace-scoped prefix, hashed with SHA-256
 * before storage, and support expiration, rotation, and revocation.
 *
 * Usage in SCIM route handlers:
 *   const auth = await authenticateScimToken(request);
 *   if (!auth.ok) return auth.response;
 *   // auth.workspaceId is now available
 */

import { NextRequest, NextResponse } from "next/server";
import { getPrisma, withDatabaseRetry } from "@/lib/db";

const TOKEN_PREFIX = "tvr_scim_";
const TOKEN_BYTES = 40; // 320-bit token
const SCIM_ERROR_SCHEMA = "urn:ietf:params:scim:api:messages:2.0:Error";

export type ScimTokenContext = {
  tokenId: string;
  workspaceId: string;
  prefix: string;
};

type ScimAuthResult =
  | { ok: true; context: ScimTokenContext }
  | { ok: false; response: NextResponse };

/**
 * Generate a new SCIM Bearer token.
 * Returns the raw token (shown only once) and its prefix for identification.
 */
export function generateScimToken(): { raw: string; prefix: string } {
  const randomBytes = crypto.getRandomValues(new Uint8Array(TOKEN_BYTES));
  const tokenBody = Buffer.from(randomBytes).toString("base64url");
  const prefix = TOKEN_PREFIX + tokenBody.slice(0, 8);
  const raw = TOKEN_PREFIX + tokenBody;
  return { raw, prefix };
}

/**
 * Hash a SCIM token for secure storage.
 */
export async function hashScimToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Buffer.from(digest).toString("hex");
}

/**
 * Authenticate an incoming SCIM request using its Bearer token.
 */
export async function authenticateScimToken(request: NextRequest): Promise<ScimAuthResult> {
  const authorization = request.headers.get("authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) {
    return { ok: false, response: scimError("Bearer token is required.", 401) };
  }

  const rawToken = authorization.slice("Bearer ".length).trim();
  if (!rawToken.startsWith(TOKEN_PREFIX)) {
    return { ok: false, response: scimError("Invalid SCIM token format.", 401) };
  }

  const hashedToken = await hashScimToken(rawToken);
  const prisma = getPrisma();

  const token = await withDatabaseRetry(
    () =>
      prisma.scimToken.findUnique({
        where: { hashedToken },
        select: {
          id: true,
          workspaceId: true,
          prefix: true,
          active: true,
          expiresAt: true,
        },
      }),
    { label: "scim-token-lookup" },
  );

  if (!token) {
    return { ok: false, response: scimError("Invalid or revoked SCIM token.", 401) };
  }

  if (!token.active) {
    return { ok: false, response: scimError("This SCIM token has been revoked.", 401) };
  }

  if (token.expiresAt && token.expiresAt < new Date()) {
    return { ok: false, response: scimError("This SCIM token has expired.", 401) };
  }

  // Update last used timestamp asynchronously — do not await to keep latency low
  prisma.scimToken
    .update({
      where: { id: token.id },
      data: { lastUsedAt: new Date() },
    })
    .catch(() => {
      // Non-critical — do not throw
    });

  return {
    ok: true,
    context: {
      tokenId: token.id,
      workspaceId: token.workspaceId,
      prefix: token.prefix,
    },
  };
}

function scimError(detail: string, status: number): NextResponse {
  return NextResponse.json(
    {
      schemas: [SCIM_ERROR_SCHEMA],
      status: String(status),
      detail,
    },
    { status },
  );
}

/**
 * Create a new SCIM token for a workspace.
 * Only one active token per workspace is recommended; this does not enforce that constraint
 * but callers should revoke the previous token before issuing a new one.
 */
export async function createScimToken(
  workspaceId: string,
  name: string,
  expiresAt?: Date,
): Promise<{ raw: string; tokenId: string; prefix: string }> {
  const { raw, prefix } = generateScimToken();
  const hashedToken = await hashScimToken(raw);
  const prisma = getPrisma();

  const token = await prisma.scimToken.create({
    data: {
      workspaceId,
      name,
      hashedToken,
      prefix,
      active: true,
      expiresAt: expiresAt ?? null,
    },
  });

  return { raw, tokenId: token.id, prefix };
}

/**
 * Revoke a SCIM token by ID. Logs the revocation to the audit trail.
 */
export async function revokeScimToken(
  tokenId: string,
  workspaceId: string,
  revokedByUserId?: string,
): Promise<void> {
  const prisma = getPrisma();

  await prisma.scimToken.updateMany({
    where: { id: tokenId, workspaceId },
    data: { active: false },
  });

  await prisma.auditLog.create({
    data: {
      workspaceId,
      userId: revokedByUserId ?? null,
      action: "scim.token.revoked",
      entity: "scim_token",
      metadata: { tokenId },
    },
  });
}
