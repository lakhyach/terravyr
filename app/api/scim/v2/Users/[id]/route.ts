import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson } from "@/lib/http";
import { authenticateScimToken } from "@/lib/scim-auth";

export const runtime = "nodejs";

function scimBaseUrl(request: NextRequest) {
  return new URL(request.url).origin;
}

function userPayload(user: { id: string; externalId: string; userName: string; email: string; givenName: string | null; familyName: string | null; active: boolean; createdAt: Date; updatedAt: Date }, request: NextRequest) {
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

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const auth = await authenticateScimToken(request);
    if (!auth.ok) return auth.response;
    const { id } = await context.params;
    const prisma = getPrisma();
    const target = await prisma.scimUser.findFirst({
      where: { workspaceId: auth.context.workspaceId, OR: [{ id }, { externalId: id }] },
    });
    if (!target) return NextResponse.json({ schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], status: "404", detail: "User not found." }, { status: 404 });
    return NextResponse.json(userPayload(target, request));
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], status: "500", detail: "SCIM user fetch failed." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await authenticateScimToken(request);
    if (!auth.ok) return auth.response;
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const prisma = getPrisma();
    const target = await prisma.scimUser.findFirst({
      where: { workspaceId: auth.context.workspaceId, OR: [{ id }, { externalId: id }] },
    });
    if (!target) return NextResponse.json({ schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], status: "404", detail: "User not found." }, { status: 404 });
    // Handle SCIM PATCH Operations (RFC 7644)
    let updateData: Record<string, unknown> = {};
    if (Array.isArray(body.Operations)) {
      for (const op of body.Operations) {
        if (op.op?.toLowerCase() === "replace" && op.value) {
          if (typeof op.value.active === "boolean") updateData.active = op.value.active;
          if (op.value.userName) updateData.userName = op.value.userName;
          if (op.value.name?.givenName) updateData.givenName = op.value.name.givenName;
          if (op.value.name?.familyName) updateData.familyName = op.value.name.familyName;
        }
      }
    } else {
      updateData = {
        userName: body.userName ?? target.userName,
        email: body.email ?? target.email,
        givenName: body.name?.givenName ?? target.givenName,
        familyName: body.name?.familyName ?? target.familyName,
        active: typeof body.active === "boolean" ? body.active : target.active,
      };
    }
    const updated = await prisma.scimUser.update({
      where: { id: target.id },
      data: { ...updateData, rawPayload: body as unknown as object },
    });
    await prisma.auditLog.create({
      data: { workspaceId: auth.context.workspaceId, action: "scim.user.updated", entity: "scim_user", metadata: { externalId: target.externalId, source: "idp" } },
    });
    return NextResponse.json(userPayload(updated, request));
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], status: "500", detail: "SCIM user update failed." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const auth = await authenticateScimToken(request);
    if (!auth.ok) return auth.response;
    const { id } = await context.params;
    const prisma = getPrisma();
    const target = await prisma.scimUser.findFirst({
      where: { workspaceId: auth.context.workspaceId, OR: [{ id }, { externalId: id }] },
    });
    if (!target) return NextResponse.json({ schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], status: "404", detail: "User not found." }, { status: 404 });
    await prisma.scimUser.update({ where: { id: target.id }, data: { active: false } });
    await prisma.scimGroupMember.deleteMany({ where: { userId: target.id } });
    await prisma.auditLog.create({
      data: { workspaceId: auth.context.workspaceId, action: "scim.user.deprovisioned", entity: "scim_user", metadata: { externalId: target.externalId, source: "idp" } },
    });
    return new Response(null, { status: 204 });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], status: "500", detail: "SCIM user deactivation failed." }, { status: 500 });
  }
}