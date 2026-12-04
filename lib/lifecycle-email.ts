import { getPrisma } from "@/lib/db";
import { InfrastructureError } from "@/lib/env";
import { sendEmail, type EmailMessage } from "@/lib/email";

export async function sendLoggedEmail({
  workspaceId,
  message,
}: {
  workspaceId?: string;
  message: EmailMessage;
}) {
  const prisma = getPrisma();

  try {
    await sendEmail(message);
    await prisma.emailLog.create({
      data: {
        workspaceId,
        to: message.to,
        subject: message.subject,
        provider: "sendgrid",
        status: "sent",
      },
    });

    return { sent: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown email error";
    await prisma.emailLog.create({
      data: {
        workspaceId,
        to: message.to,
        subject: message.subject,
        provider: "sendgrid",
        status: error instanceof InfrastructureError ? "blocked_missing_provider" : "failed",
        error: errorMessage,
      },
    });

    return {
      sent: false,
      error: error instanceof InfrastructureError ? error : undefined,
      errorMessage,
    };
  }
}

export async function sha256(value: string) {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
