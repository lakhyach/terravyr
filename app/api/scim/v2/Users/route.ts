import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { authenticateScimToken } from "@/lib/scim-auth";

export const runtime = "nodejs";

const scimUserSchema = z.object({
  externalId: z.string().trim().min(1).max(120).optional(),
  userName: z.string().trim().min(1).max(160),
  emails: z.array(z.object({ value: z.string().trim().email(), primary: z.boolean().optional() })).min(1).optional(),
  name: z.object({ givenName: z.string().trim().max(80).optional(), familyName: z.string().trim().max(80).optional() }).optional(),
  active: z.boolean().default(true),
});

function scimBaseUrl(request: NextRequest) {
  return new URL(request.url).origin;
}

function scimUserPayload(user: { id: string; externalId: string; userName: string; email: string; givenName: string | null; familyName: string | null; active: boolean; createdAt: Date; updatedAt: Date }, request: NextRequest) {
  return {
    schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
    id: user.id,
    externalId: user.externalId,
    userName: user.userName,
    name: { givenName: user.givenName, familyName: user.familyName },
    emails: [{ value: user.email, primary: true }],
    active: user.active,
    meta: {
      resourceType: "User",
      created: user.createdAt.toISOString(),
      lastModified: user.updatedAt.toISOString(),
      location: `${scimBaseUrl(request)}/api/scim/v2/Users/${user.id}`,
    },
  };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateScimToken(request);
    if (!auth.ok) return auth.response;
    await enforceRateLimit(`scim:${auth.context.workspaceId}`, 60, 60);
    const prisma = getPrisma();
    const { searchParams } = new URL(request.url);
    const startIndex = Math.max(1, Number(searchParams.get("startIndex") ?? "1"));
    const count = Math.min(100, Math.max(1, Number(searchParams.get("count") ?? "100")));

    const users = await prisma.scimUser.findMany({
      where: { workspaceId: auth.context.workspaceId },
      orderBy: { createdAt: "asc" },
      skip: startIndex - 1,
      take: count,
    });
    const total = await prisma.scimUser.count({ where: { workspaceId: auth.context.workspaceId } });

    return NextResponse.json({
      schemas: ["urn:ietf:params:scim:api:messages:2.0:ListResponse"],
      totalResults: total,
      startIndex,
      itemsPerPage: users.length,
      Resources: users.map((u) => scimUserPayload(u, request)),
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], status: "500", detail: "SCIM user listing failed." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authenticateScimToken(request);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const parsed = scimUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], status: "400", detail: "userName and emails are required." }, { status: 400 });
    }

    const externalId = String(parsed.data.externalId ?? parsed.data.userName);
    const primaryEmail = (parsed.data.emails?.find((e) => e.primary)?.value ?? parsed.data.emails?.[0]?.value ?? parsed.data.userName).toLowerCase();

    const prisma = getPrisma();
    const existing = await prisma.scimUser.findUnique({
      where: { workspaceId_externalId: { workspaceId: auth.context.workspaceId, externalId } },
    });
    const upserted = existing
      ? await prisma.scimUser.update({
          where: { id: existing.id },
          data: { userName: parsed.data.userName, email: primaryEmail, givenName: parsed.data.name?.givenName ?? null, familyName: parsed.data.name?.familyName ?? null, active: parsed.data.active, rawPayload: body as object },
        })
      : await prisma.scimUser.create({
          data: { workspaceId: auth.context.workspaceId, externalId, userName: parsed.data.userName, email: primaryEmail, givenName: parsed.data.name?.givenName ?? null, familyName: parsed.data.name?.familyName ?? null, active: parsed.data.active, rawPayload: body as object },
        });
    await prisma.auditLog.create({
      data: { workspaceId: auth.context.workspaceId, action: existing ? "scim.user.updated" : "scim.user.provisioned", entity: "scim_user", metadata: { externalId, email: primaryEmail, source: "idp" } },
    });
    return NextResponse.json(scimUserPayload(upserted, request), { status: existing ? 200 : 201 });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], status: "500", detail: "SCIM user creation failed." }, { status: 500 });
  }
}