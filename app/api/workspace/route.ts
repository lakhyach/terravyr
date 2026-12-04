import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { requireUser } from "@/lib/session";

const workspaceSchema = z.object({
  name: z.string().trim().min(2),
  region: z.string().trim().min(2),
  primaryCrop: z.string().trim().min(2),
});

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser();
    const contentType = request.headers.get("content-type") || "";
    const raw = contentType.includes("application/json")
      ? await request.json()
      : Object.fromEntries((await request.formData()).entries());
    const parsed = workspaceSchema.safeParse(raw);

    if (!parsed.success) {
      return jsonError("Workspace name, region, and primary crop are required.", 422);
    }

    const prisma = getPrisma();
    const workspace = await prisma.$transaction(async (tx) => {
      const workspace = await tx.workspace.update({
        where: { id: user.workspaceId },
        data: {
          name: parsed.data.name,
          region: parsed.data.region,
          primaryCrop: parsed.data.primaryCrop,
        },
      });

      await tx.auditLog.create({
        data: {
          workspaceId: user.workspaceId,
          userId: user.id,
          action: "workspace.updated",
          entity: "workspace",
          metadata: { target: workspace.name },
        },
      });

      return workspace;
    });

    return NextResponse.json({ workspace });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Workspace update failed." }, { status: 500 });
  }
}
