import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { assertEntitlements, EntitlementError } from "@/lib/entitlements";
import { InfrastructureError } from "@/lib/env";
import { entitlementJson, infrastructureJson, jsonError } from "@/lib/http";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { hasWorkspaceRole, requireUser } from "@/lib/session";
import { allowedEvidenceContentTypes, createSignedUpload } from "@/lib/storage";

const uploadSchema = z.object({
  files: z
    .array(
      z.object({
        name: z.string().min(1),
        type: z.string().min(1).refine((value) => allowedEvidenceContentTypes.has(value), "Unsupported evidence content type."),
        size: z.number().int().positive().max(50 * 1024 * 1024),
      }),
    )
    .min(1)
    .max(10),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["analyst"])) return jsonError("Analyst access is required to upload evidence.", 403);
    await enforceRateLimit(`upload:sign:${user.workspaceId}:${user.id}`, 30, 60);
    const parsed = uploadSchema.safeParse(await request.json());

    if (!parsed.success) {
      return jsonError("Upload requests require 1-10 supported evidence files under 50MB with name, type, and size.", 422);
    }

    const totalMb = Math.ceil(parsed.data.files.reduce((sum, file) => sum + file.size, 0) / (1024 * 1024));
    await assertEntitlements(user.workspaceId, [
      { feature: "upload_files", increment: parsed.data.files.length },
      { feature: "storage_mb", increment: Math.max(1, totalMb) },
      ...parsed.data.files.map((file) => ({
        feature: "upload_file_size_mb" as const,
        increment: Math.ceil(file.size / (1024 * 1024)),
      })),
    ]);

    const uploads = await Promise.all(
      parsed.data.files.map((file) =>
        createSignedUpload({
          workspaceId: user.workspaceId,
          fileName: file.name,
          contentType: file.type,
          size: file.size,
        }),
      ),
    );

    const prisma = getPrisma();
    await withDatabaseRetry(() =>
      prisma.$transaction([
        prisma.auditLog.create({
          data: {
            workspaceId: user.workspaceId,
            userId: user.id,
            action: "upload.signed",
            entity: "evidence_upload",
            metadata: {
              target: `${uploads.length} upload${uploads.length === 1 ? "" : "s"}`,
              files: uploads.map((upload) => upload.key),
            },
          },
        }),
        prisma.usageEvent.create({
          data: {
            workspaceId: user.workspaceId,
            category: "storage_mb",
            units: Math.max(1, totalMb),
            metadata: {
              files: uploads.map((upload) => upload.key),
              note: "Reserved when signed upload URLs are issued.",
            },
          },
        }),
      ]),
      { label: "signed-upload-log" },
    );

    return NextResponse.json({
      expiresAt: new Date(Date.now() + 1000 * 60 * 15).toISOString(),
      uploads,
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    if (error instanceof EntitlementError) return entitlementJson(error);
    console.error(error);
    return NextResponse.json({ error: "Signed upload creation failed." }, { status: 500 });
  }
}
