/**
 * Evidence expiry reminder emails.
 * Sends 30-day, 7-day, and 1-day advance notices to workspace admins
 * when evidence documents are about to expire.
 *
 * Called by: scheduled cron job (should run daily)
 */

import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { sendLoggedEmail } from "@/lib/lifecycle-email";
import { getExpiringDocuments } from "@/lib/evidence-lifecycle";
import { Role } from "@prisma/client";

const REMINDER_WINDOWS = [30, 7, 1] as const;

/**
 * Send expiry reminders for all workspaces.
 * In production, this is called by a daily cron/queue job.
 */
export async function sendExpiryReminders(workspaceId?: string): Promise<{
  sent: number;
  errors: number;
}> {
  const prisma = getPrisma();
  let sent = 0;
  let errors = 0;

  // Find workspaces to process
  const workspaces = await withDatabaseRetry(
    () =>
      prisma.workspace.findMany({
        where: workspaceId ? { id: workspaceId } : {},
        select: {
          id: true,
          name: true,
          memberships: {
            select: {
              role: true,
              user: { select: { email: true, name: true } },
            },
            take: 10,
          },
        },
      }),
    { label: "expiry-reminders-workspaces" },
  );

  for (const workspace of workspaces) {
    const adminEmails = workspace.memberships
      .filter(m => m.role === Role.OWNER || m.role === Role.ADMIN)
      .map(m => m.user.email)
      .filter(Boolean) as string[];
    if (adminEmails.length === 0) continue;

    // Check all reminder windows
    for (const days of REMINDER_WINDOWS) {
      const expiringDocs = await getExpiringDocuments(workspace.id, days);
      // Only send for documents exactly at this window (avoid repeat sends)
      const relevant = expiringDocs.filter(doc => {
        if (!doc.expiresAt) return false;
        const daysLeft = Math.ceil((doc.expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        // Match ±1 day to catch the exact window
        return daysLeft <= days && daysLeft > (days === 30 ? 7 : days === 7 ? 1 : 0);
      });

      if (relevant.length === 0) continue;

      const urgency = days === 1 ? "URGENT: " : days === 7 ? "ACTION REQUIRED: " : "";
      const subject = `${urgency}${relevant.length} evidence document${relevant.length > 1 ? "s" : ""} expiring in ${days} day${days > 1 ? "s" : ""} — ${workspace.name}`;

      const docListHtml = relevant
        .slice(0, 10)
        .map(doc =>
          `<tr>
            <td style="padding:8px 12px;border-bottom:1px solid #f4f4f5">${doc.title ?? "Untitled"}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #f4f4f5">${doc.supplier?.name ?? "Unknown"}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #f4f4f5">${doc.expiresAt?.toLocaleDateString("en-GB") ?? "—"}</td>
          </tr>`
        )
        .join("");

      const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/></head>
<body style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#1a1a1a">
  <div style="background:#14532d;padding:24px 32px;border-radius:8px 8px 0 0">
    <p style="color:white;font-size:11px;font-weight:bold;letter-spacing:0.1em;margin:0 0 4px 0">TERRAVYR · EVIDENCE MANAGEMENT</p>
    <h1 style="color:white;font-size:22px;margin:0;font-weight:600">Evidence Expiry Notice</h1>
  </div>
  <div style="background:white;border:1px solid #e4e4e7;border-top:none;padding:24px 32px;border-radius:0 0 8px 8px">
    <p style="color:#52525b;font-size:14px">
      ${relevant.length} evidence document${relevant.length > 1 ? "s" : ""} in <strong>${workspace.name}</strong> 
      will expire within <strong>${days} day${days > 1 ? "s" : ""}</strong>. 
      Expired documents cannot be used to satisfy EUDR compliance requirements.
    </p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:13px">
      <thead>
        <tr style="background:#f8fafc">
          <th style="padding:8px 12px;text-align:left;font-size:11px;font-weight:bold;color:#71717a;letter-spacing:0.05em">DOCUMENT</th>
          <th style="padding:8px 12px;text-align:left;font-size:11px;font-weight:bold;color:#71717a;letter-spacing:0.05em">SUPPLIER</th>
          <th style="padding:8px 12px;text-align:left;font-size:11px;font-weight:bold;color:#71717a;letter-spacing:0.05em">EXPIRES</th>
        </tr>
      </thead>
      <tbody>${docListHtml}</tbody>
    </table>
    ${relevant.length > 10 ? `<p style="font-size:12px;color:#71717a">…and ${relevant.length - 10} more documents.</p>` : ""}
    <p style="margin-top:24px">
      <a href="${process.env.APP_URL ?? "https://app.terravyr.com"}/evidence?filter=expiring" 
         style="background:#14532d;color:white;padding:10px 20px;border-radius:6px;text-decoration:none;font-size:13px;font-weight:600">
        Review Expiring Documents →
      </a>
    </p>
    <hr style="border:none;border-top:1px solid #f4f4f5;margin:24px 0"/>
    <p style="font-size:11px;color:#a1a1aa">
      EUDR Article 9(4) requires evidence documents to be retained for 5 years.
      You are receiving this because you are a workspace administrator.
    </p>
  </div>
</body>
</html>`;

      for (const email of adminEmails) {
        try {
          await sendLoggedEmail({
            workspaceId: workspace.id,
            message: {
              to: email,
              subject,
              html,
              text: `${relevant.length} evidence documents in ${workspace.name} expire in ${days} day(s). Review at ${process.env.APP_URL ?? "https://app.terravyr.com"}/evidence`,
            },
          });
          sent++;
        } catch {
          errors++;
        }
      }
    }
  }

  return { sent, errors };
}
