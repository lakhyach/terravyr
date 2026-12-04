import { cookies } from "next/headers";
import { jwtVerify, SignJWT } from "jose";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { requireAuthSecret } from "@/lib/env";
import { getWorkspaceReadinessSnapshot } from "@/lib/workspace-data";

export const cookieName = "terravyr_session";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: "owner" | "admin" | "analyst" | "viewer";
  workspaceId: string;
  workspaceName: string;
  workspaceRegion: string;
  workspaceCommodity: string;
  readiness: number;
};

const roleRank: Record<SessionUser["role"], number> = {
  viewer: 0,
  analyst: 1,
  admin: 2,
  owner: 3,
};

type SessionClaims = Pick<SessionUser, "id" | "email" | "workspaceId">;
type SignedSessionClaims = SessionClaims & { v?: number; sid?: string };

/** Minimal, dependency-free User-Agent parser for device-management display. */
export function parseUserAgent(ua: string | null | undefined): {
  browser: string;
  os: string;
  deviceType: string;
} {
  const s = ua ?? "";
  let browser = "Unknown browser";
  if (/edg/i.test(s)) browser = "Edge";
  else if (/opr|opera/i.test(s)) browser = "Opera";
  else if (/chrome|chromium|crios/i.test(s)) browser = "Chrome";
  else if (/firefox|fxios/i.test(s)) browser = "Firefox";
  else if (/safari/i.test(s)) browser = "Safari";

  let os = "Unknown OS";
  if (/windows/i.test(s)) os = "Windows";
  else if (/iphone|ipad|ipod/i.test(s)) os = "iOS";
  else if (/mac os x|macintosh/i.test(s)) os = "macOS";
  else if (/android/i.test(s)) os = "Android";
  else if (/linux/i.test(s)) os = "Linux";

  let deviceType = "Desktop";
  if (/ipad|tablet/i.test(s)) deviceType = "Tablet";
  else if (/mobi|iphone|android.*mobile/i.test(s)) deviceType = "Mobile";

  return { browser, os, deviceType };
}

export type MfaPendingClaims = {
  mfaPending: true;
  id: string;
  email: string;
  workspaceId: string;
};

export const mfaPendingCookieName = "terravyr_mfa_pending";

function secretKey() {
  return new TextEncoder().encode(requireAuthSecret());
}

export function sessionCookieOptions() {
  const allowInsecureLocalCookies = process.env["ALLOW_INSECURE_LOCAL_COOKIES"] === "true";
  const localLoopbackRuntime = isLoopbackRuntimeUrl(process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "");

  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production" && !allowInsecureLocalCookies && !localLoopbackRuntime,
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  };
}

function isLoopbackRuntimeUrl(value: string) {
  if (!value) return false;
  try {
    const hostname = new URL(value).hostname;
    return ["localhost", "127.0.0.1", "::1", "0.0.0.0"].includes(hostname);
  } catch {
    return false;
  }
}

export async function signSessionToken(user: SessionClaims) {
  // Embed the user's current session version. Bumping User.sessionVersion in the
  // DB immediately invalidates every previously-issued token (force logout /
  // logout-all-devices / password change), since getSessionUser compares them.
  const prisma = getPrisma();
  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { sessionVersion: true },
  });
  const v = dbUser?.sessionVersion ?? 0;
  return new SignJWT({ ...user, v })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secretKey());
}

/**
 * Issue a session token backed by a DeviceSession registry row. Used by every
 * real login path so the session can be listed and selectively revoked. The
 * JWT carries the row id (sid); getSessionUser rejects revoked/missing sids.
 */
export async function issueSessionToken(
  user: SessionClaims,
  device: { userAgent?: string | null; ip?: string | null; country?: string | null } = {},
) {
  const prisma = getPrisma();
  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { sessionVersion: true },
  });
  const v = dbUser?.sessionVersion ?? 0;
  const { browser, os, deviceType } = parseUserAgent(device.userAgent);
  const session = await prisma.deviceSession.create({
    data: {
      userId: user.id,
      workspaceId: user.workspaceId,
      userAgent: device.userAgent ?? null,
      browser,
      os,
      deviceType,
      ip: device.ip ?? null,
      country: device.country ?? null,
    },
    select: { id: true },
  });
  const token = await new SignJWT({ ...user, v, sid: session.id })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secretKey());
  return { token, sessionId: session.id };
}

export async function signMfaPendingToken(claims: Omit<MfaPendingClaims, "mfaPending">) {
  return new SignJWT({ ...claims, mfaPending: true })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(secretKey());
}

export async function verifyMfaPendingToken(token: string): Promise<MfaPendingClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (payload.mfaPending !== true) return null;
    return payload as unknown as MfaPendingClaims;
  } catch {
    return null;
  }
}

export function mfaPendingCookieOptions() {
  return {
    ...sessionCookieOptions(),
    maxAge: 60 * 5, // 5 minutes
  };
}

export async function createSession(user: SessionClaims) {
  const token = await signSessionToken(user);

  const cookieStore = await cookies();
  cookieStore.set(cookieName, token, sessionCookieOptions());
}

export async function clearSession() {
  const cookieStore = await cookies();
  cookieStore.delete(cookieName);
}

/**
 * Immediately invalidates every active session for a user across all devices by
 * bumping their session version. Any JWT issued before this call will fail the
 * version check in getSessionUser on its next request (API, dashboard, and SSE
 * re-validation), with no stale access remaining.
 */
export async function revokeAllSessions(userId: string): Promise<number> {
  const prisma = getPrisma();
  const [updated] = await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { sessionVersion: { increment: 1 } },
      select: { sessionVersion: true },
    }),
    prisma.deviceSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: "Logged out of all devices" },
    }),
  ]);
  return updated.sessionVersion;
}

/** Read the current request's session id (sid) from the cookie, if present. */
export async function peekSessionSid(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(cookieName)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    return (payload as SignedSessionClaims).sid ?? null;
  } catch {
    return null;
  }
}

/** List a user's active (non-revoked) device sessions, flagging the current one. */
export async function listUserDeviceSessions(userId: string, currentSid: string | null) {
  const prisma = getPrisma();
  const sessions = await prisma.deviceSession.findMany({
    where: { userId, revokedAt: null },
    orderBy: { lastSeenAt: "desc" },
    select: {
      id: true,
      browser: true,
      os: true,
      deviceType: true,
      ip: true,
      country: true,
      createdAt: true,
      lastSeenAt: true,
    },
  });
  return sessions.map((s) => ({
    id: s.id,
    browser: s.browser ?? "Unknown",
    os: s.os ?? "Unknown",
    deviceType: s.deviceType ?? "Desktop",
    ip: s.ip ?? null,
    country: s.country ?? null,
    createdAt: s.createdAt.toISOString(),
    lastSeenAt: s.lastSeenAt.toISOString(),
    current: s.id === currentSid,
  }));
}

/**
 * Revoke a single device session. Scoped to the requesting user, so one user can
 * never revoke another user's (or workspace's) session. Returns false if the
 * session does not belong to the user (caller should return 404).
 */
export async function revokeDeviceSession(
  userId: string,
  sessionId: string,
  reason = "Revoked by user",
): Promise<boolean> {
  const prisma = getPrisma();
  const result = await prisma.deviceSession.updateMany({
    where: { id: sessionId, userId },
    data: { revokedAt: new Date(), revokedReason: reason },
  });
  return result.count > 0;
}

/** Whether a given session id is still live (used by SSE re-validation). */
export async function isDeviceSessionActive(sid: string): Promise<boolean> {
  const prisma = getPrisma();
  const s = await prisma.deviceSession.findUnique({
    where: { id: sid },
    select: { revokedAt: true },
  });
  return !!s && !s.revokedAt;
}

export const getSessionUser = cache(async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(cookieName)?.value;
  if (!token) return null;

  let claims: SignedSessionClaims;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    claims = payload as SignedSessionClaims;
  } catch {
    return null;
  }

  if (!claims.id || !claims.workspaceId) return null;

  const prisma = getPrisma();
  // Runs on EVERY authenticated request — wrap in retry so a Neon serverless
  // cold-start (which throws "Can't reach database server" on the first hit)
  // is ridden out instead of failing the page.
  const membership = await withDatabaseRetry(() =>
    prisma.membership.findUnique({
      where: {
        userId_workspaceId: {
          userId: claims.id,
          workspaceId: claims.workspaceId,
        },
      },
      include: {
        user: true,
        workspace: true,
      },
    }),
  );

  if (!membership || membership.user.email !== claims.email) return null;
  // Server-side session revocation: a stale session version means this token was
  // invalidated (logout-all-devices, password change, forced revocation).
  if ((claims.v ?? 0) !== membership.user.sessionVersion) return null;

  // Device-session registry: if the token carries a session id, it must still be
  // a live (non-revoked) registry row. Enables selective per-device revocation.
  if (claims.sid) {
    const device = await prisma.deviceSession.findUnique({
      where: { id: claims.sid },
      select: { id: true, userId: true, revokedAt: true, lastSeenAt: true },
    });
    if (!device || device.userId !== claims.id || device.revokedAt) return null;
    // Throttled last-seen update (avoid a write on every request).
    if (Date.now() - device.lastSeenAt.getTime() > 60_000) {
      void prisma.deviceSession
        .update({ where: { id: device.id }, data: { lastSeenAt: new Date() } })
        .catch(() => undefined);
    }
  }
  const readinessSnapshot = await getWorkspaceReadinessSnapshot(membership.workspace.id);

  return {
    id: membership.user.id,
    name: membership.user.name || membership.user.email.split("@")[0] || "Terravyr user",
    email: membership.user.email,
    role: membership.role.toLowerCase() as SessionUser["role"],
    workspaceId: membership.workspace.id,
    workspaceName: membership.workspace.name,
    workspaceRegion: membership.workspace.region,
    workspaceCommodity: membership.workspace.primaryCrop,
    readiness: readinessSnapshot.readiness,
  } satisfies SessionUser;
});

export async function requireUser() {
  const user = await getSessionUser();
  if (!user) redirect("/signin");
  return user;
}

export function hasWorkspaceRole(user: SessionUser, allowed: SessionUser["role"][]) {
  return allowed.some((role) => roleRank[user.role] >= roleRank[role]);
}

export async function requireWorkspaceRole(allowed: SessionUser["role"][]) {
  const user = await requireUser();
  if (!hasWorkspaceRole(user, allowed)) redirect("/dashboard");
  return user;
}
