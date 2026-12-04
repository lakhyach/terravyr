import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson } from "@/lib/http";
import { authenticateScimToken } from "@/lib/scim-auth";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const auth = await authenticateScimToken(request);
    if (!auth.ok) return auth.response;
    const { id } = await context.params;
    const prisma = getPrisma();
    const group = await prisma.scimGroup.findFirst({
      where: { workspaceId: auth.context.workspaceId, OR: [{ id }, { externalId: id }] },
    });
    if (!group) return NextResponse.json({ schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], status: "404", detail: "Group not found." }, { status: 404 });
    await prisma.scimGroupMember.deleteMany({ where: { groupId: group.id } });
    await prisma.scimGroup.delete({ where: { id: group.id } });
    await prisma.auditLog.create({
      data: { workspaceId: auth.context.workspaceId, action: "scim.group.deleted", entity: "scim_group", metadata: { externalId: group.externalId, source: "idp" } },
    });
    return new Response(null, { status: 204 });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], status: "500", detail: "SCIM group delete failed." }, { status: 500 });
  }
}