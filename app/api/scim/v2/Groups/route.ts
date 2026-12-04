import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { authenticateScimToken } from "@/lib/scim-auth";

export const runtime = "nodejs";

const scimGroupSchema = z.object({
  externalId: z.string().trim().min(1).max(120).optional(),
  displayName: z.string().trim().min(1).max(160),
  members: z.array(z.object({ value: z.string().min(1), display: z.string().optional() })).max(500).default([]),
});

function baseUrl(request: NextRequest) {
  return new URL(request.url).origin;
}

function groupPayload(group: { id: string; externalId: string; displayName: string; createdAt: Date; updatedAt: Date }, members: string[], request: NextRequest) {
  return {
    schemas: ["urn:ietf:params:scim:schemas:core:2.0:Group"],
    id: group.id,
    externalId: group.externalId,
    displayName: group.displayName,
    members: members.map((value) => ({ value })),
    meta: {
      resourceType: "Group",
      created: group.createdAt.toISOString(),
      lastModified: group.updatedAt.toISOString(),
      location: `${baseUrl(request)}/api/scim/v2/Groups/${group.id}`,
    },
  };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateScimToken(request);
    if (!auth.ok) return auth.response;
    await enforceRateLimit(`scim:${auth.context.workspaceId}`, 60, 60);
    const prisma = getPrisma();
    const groups = await prisma.scimGroup.findMany({
      where: { workspaceId: auth.context.workspaceId },
      orderBy: { createdAt: "asc" },
    });
    const memberships = await prisma.scimGroupMember.findMany({
      where: { groupId: { in: groups.map((g) => g.id) } },
    });
    return NextResponse.json({
      schemas: ["urn:ietf:params:scim:api:messages:2.0:ListResponse"],
      totalResults: groups.length,
      startIndex: 1,
      itemsPerPage: groups.length,
      Resources: groups.map((g) => groupPayload(g, memberships.filter((m) => m.groupId === g.id).map((m) => m.userId), request)),
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], status: "500", detail: "SCIM group listing failed." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authenticateScimToken(request);
    if (!auth.ok) return auth.response;
    const body = await request.json();
    const parsed = scimGroupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], status: "400", detail: "displayName is required." }, { status: 400 });
    }

    const externalId = String(parsed.data.externalId ?? parsed.data.displayName);
    const memberIds = parsed.data.members.map((m) => m.value);
    const prisma = getPrisma();
    const existing = await prisma.scimGroup.findUnique({
      where: { workspaceId_externalId: { workspaceId: auth.context.workspaceId, externalId } },
    });
    const group = existing
      ? await prisma.scimGroup.update({
          where: { id: existing.id },
          data: { displayName: parsed.data.displayName, rawPayload: body as unknown as object },
        })
      : await prisma.scimGroup.create({
          data: { workspaceId: auth.context.workspaceId, externalId, displayName: parsed.data.displayName, rawPayload: body as unknown as object },
        });
    await prisma.scimGroupMember.deleteMany({ where: { groupId: group.id } });
    if (memberIds.length) {
      await prisma.scimGroupMember.createMany({
        data: memberIds.map((userId) => ({ groupId: group.id, userId, workspaceId: auth.context.workspaceId })),
        skipDuplicates: true,
      });
    }
    await prisma.auditLog.create({
      data: { workspaceId: auth.context.workspaceId, action: existing ? "scim.group.updated" : "scim.group.provisioned", entity: "scim_group", metadata: { externalId, members: memberIds.length, source: "idp" } },
    });
    return NextResponse.json(groupPayload(group, memberIds, request), { status: existing ? 200 : 201 });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], status: "500", detail: "SCIM group creation failed." }, { status: 500 });
  }
}