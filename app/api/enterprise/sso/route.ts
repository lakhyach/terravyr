import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { hasWorkspaceRole, requireUser } from "@/lib/session";

export const runtime = "nodejs";

const ssoConfigSchema = z.object({
  enabled: z.boolean().default(false),
  provider: z.enum(["saml", "oidc"]).default("saml"),
  metadataUrl: z.string().url().optional().or(z.literal("")),
  entityId: z.string().max(200).optional().or(z.literal("")),
  ssoUrl: z.string().url().optional().or(z.literal("")),
  domains: z.array(z.string().min(3).max(120)).max(20).default([]),
  certificate: z.string().max(20_000).optional().or(z.literal("")),
});

export async function GET() {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["admin"])) return jsonError("Admin access is required.", 403);
    const prisma = getPrisma();
    const config = await prisma.ssoConfig.findUnique({ where: { workspaceId: user.workspaceId } });
    return NextResponse.json({ config });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "SSO config load failed." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["admin"])) return jsonError("Admin access is required.", 403);
    const parsed = ssoConfigSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError("Invalid SSO configuration payload.", 422);

    const prisma = getPrisma();
    const config = await prisma.ssoConfig.upsert({
      where: { workspaceId: user.workspaceId },
      create: {
        workspaceId: user.workspaceId,
        enabled: parsed.data.enabled,
        provider: parsed.data.provider,
        metadataUrl: parsed.data.metadataUrl || null,
        entityId: parsed.data.entityId || null,
        ssoUrl: parsed.data.ssoUrl || null,
        certificate: parsed.data.certificate || null,
        domains: parsed.data.domains,
      },
      update: {
        enabled: parsed.data.enabled,
        provider: parsed.data.provider,
        metadataUrl: parsed.data.metadataUrl || null,
        entityId: parsed.data.entityId || null,
        ssoUrl: parsed.data.ssoUrl || null,
        certificate: parsed.data.certificate || null,
        domains: parsed.data.domains,
      },
    });
    await prisma.auditLog.create({
      data: {
        workspaceId: user.workspaceId,
        userId: user.id,
        action: "sso.config.updated",
        entity: "sso_config",
        metadata: { enabled: parsed.data.enabled, provider: parsed.data.provider, domains: parsed.data.domains },
      },
    });
    return NextResponse.json({ config });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "SSO config update failed." }, { status: 500 });
  }
}
