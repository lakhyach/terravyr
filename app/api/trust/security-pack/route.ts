import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { infrastructureJson, jsonError } from "@/lib/http";
import { sendLoggedEmail } from "@/lib/lifecycle-email";
import { getSessionUser } from "@/lib/session";

const requestSchema = z.object({
  email: z.string().trim().email().toLowerCase().optional(),
  name: z.string().trim().min(2).max(120).optional(),
  company: z.string().trim().min(2).max(160).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const sessionUser = await getSessionUser();
    const body = request.headers.get("content-type")?.includes("application/json")
      ? await request.json().catch(() => ({}))
      : {};
    const parsed = requestSchema.safeParse(body);

    if (!parsed.success) return jsonError("Enter a valid work email.", 422);

    const email = sessionUser?.email || parsed.data.email;
    if (!email) return jsonError("Enter a work email to request the security pack.", 422);

    const name = sessionUser?.name || parsed.data.name || email.split("@")[0] || "Security reviewer";
    const company = parsed.data.company || sessionUser?.workspaceName || "Unspecified company";
    const prisma = getPrisma();

    await prisma.$transaction(async (tx) => {
      await tx.marketingLead.upsert({
        where: { email },
        update: {
          name,
          company,
          intent: "security_pack_request",
          source: "trust_center",
          metadata: { authenticated: Boolean(sessionUser) },
        },
        create: {
          name,
          email,
          company,
          intent: "security_pack_request",
          source: "trust_center",
          metadata: { authenticated: Boolean(sessionUser) },
        },
      });

      if (sessionUser) {
        await tx.notification.create({
          data: {
            workspaceId: sessionUser.workspaceId,
            title: "Security pack requested",
            body: `${sessionUser.email} requested access to Terravyr security, privacy, and DPA materials.`,
          },
        });
      }

      await tx.customerLifecycleEvent.create({
        data: {
          workspaceId: sessionUser?.workspaceId,
          actorEmail: email,
          event: "trust.security_pack_requested",
          metadata: { source: "trust_center", authenticated: Boolean(sessionUser) },
        },
      });

      if (sessionUser) {
        await tx.auditLog.create({
          data: {
            workspaceId: sessionUser.workspaceId,
            userId: sessionUser.id,
            action: "trust.security_pack_requested",
            entity: "trust_center",
            metadata: { target: email },
          },
        });
      }
    });

    const delivery = await sendLoggedEmail({
      workspaceId: sessionUser?.workspaceId,
      message: {
        to: email,
        subject: "Terravyr security pack request received",
        text: "Terravyr received your security pack request. The team will review access and send the current security, privacy, and DPA materials.",
      },
    });

    return NextResponse.json({
      requested: true,
      emailDelivery: delivery.sent ? "sent" : "blocked",
    });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    console.error(error);
    return NextResponse.json({ error: "Security pack request failed." }, { status: 500 });
  }
}
