import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { AppShell, PageHeader } from "@/components/saas/AppShell";
import { getPrisma } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Notifications",
  description:
    "Manage email preferences, system alerts, webhook alerts, AI processing alerts, and audit notifications.",
  robots: { index: false, follow: false },
};

function boolPreference(value: unknown, key: string, fallback: boolean) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return fallback;
  const record = value as Record<string, unknown>;
  return typeof record[key] === "boolean" ? record[key] : fallback;
}

function formatDate(value?: Date | null) {
  return value ? value.toISOString().slice(0, 10) : "Not recorded";
}

export default async function NotificationsPage() {
  const user = await requireUser();
  const prisma = getPrisma();
  const [account, notifications, webhooks, aiJobs] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { notificationPreferences: true },
    }),
    prisma.notification.findMany({
      where: { workspaceId: user.workspaceId },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.webhookEndpoint.findMany({
      where: { workspaceId: user.workspaceId },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.aiJob.findMany({
      where: { workspaceId: user.workspaceId },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  async function updatePreferences(formData: FormData) {
    "use server";
    const currentUser = await requireUser();
    const tx = getPrisma();
    const notificationPreferences = {
      emailDigest: formData.get("emailDigest") === "on",
      systemAlerts: formData.get("systemAlerts") === "on",
      webhookAlerts: formData.get("webhookAlerts") === "on",
      aiProcessingAlerts: formData.get("aiProcessingAlerts") === "on",
      auditNotifications: formData.get("auditNotifications") === "on",
    };

    await tx.$transaction([
      tx.user.update({
        where: { id: currentUser.id },
        data: { notificationPreferences },
      }),
      tx.auditLog.create({
        data: {
          workspaceId: currentUser.workspaceId,
          userId: currentUser.id,
          action: "notifications.preferences_updated",
          entity: "user",
          metadata: notificationPreferences,
        },
      }),
    ]);

    revalidatePath("/notifications");
    revalidatePath("/settings");
  }

  async function markAllRead() {
    "use server";
    const currentUser = await requireUser();
    const tx = getPrisma();
    await tx.$transaction([
      tx.notification.updateMany({
        where: { workspaceId: currentUser.workspaceId, read: false },
        data: { read: true },
      }),
      tx.auditLog.create({
        data: {
          workspaceId: currentUser.workspaceId,
          userId: currentUser.id,
          action: "notifications.marked_read",
          entity: "notification",
          metadata: { target: currentUser.workspaceId },
        },
      }),
    ]);

    revalidatePath("/notifications");
    revalidatePath("/activity");
  }

  const preferences = account.notificationPreferences;
  const unreadCount = notifications.filter((notification) => !notification.read).length;
  const activeWebhooks = webhooks.filter((webhook) => webhook.status === "active").length;
  const failedJobs = aiJobs.filter((job) => job.status === "failed").length;

  return (
    <AppShell active="/notifications">
      <PageHeader
        eyebrow="Notifications"
        title="Signals for evidence operations."
        copy="Control personal notification preferences while preserving a real workspace notification and alert trail."
      />
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-sm bg-white p-6 lg:col-span-5">
          <p className="text-sm text-zinc-400">Preferences</p>
          <form action={updatePreferences} className="mt-6 grid gap-3">
            {[
              ["emailDigest", "Email digest", "Send workspace evidence and audit summaries by email."],
              ["systemAlerts", "System alerts", "Notify when operational workflows need attention."],
              ["webhookAlerts", "Webhook alerts", "Notify when webhook delivery status changes."],
              ["aiProcessingAlerts", "AI processing alerts", "Notify when extraction jobs fail or complete."],
              ["auditNotifications", "Audit notifications", "Notify when reports, review packets, or exports change."],
            ].map(([name, label, detail]) => (
              <label key={name} className="flex gap-3 rounded-sm border border-zinc-100 bg-zinc-50 p-4 text-sm font-medium">
                <input
                  name={name}
                  type="checkbox"
                  defaultChecked={boolPreference(preferences, name, true)}
                  className="mt-1 size-4"
                />
                <span>
                  <span className="block text-zinc-950">{label}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-zinc-500">{detail}</span>
                </span>
              </label>
            ))}
            <button className="mt-3 w-fit rounded-full bg-green-900 px-5 py-3 text-xs font-black uppercase tracking-wider text-white">
              Save preferences
            </button>
          </form>
        </section>

        <section className="rounded-sm bg-green-950 p-6 text-white lg:col-span-7">
          <p className="text-sm text-green-100/60">Alert posture</p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="rounded-sm bg-white/10 p-5">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-green-100/50">Unread</p>
              <p className="mt-5 text-5xl font-medium tracking-tighter">{unreadCount}</p>
            </div>
            <div className="rounded-sm bg-white/10 p-5">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-green-100/50">Webhooks</p>
              <p className="mt-5 text-5xl font-medium tracking-tighter">{activeWebhooks}</p>
            </div>
            <div className="rounded-sm bg-white/10 p-5">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-green-100/50">AI failures</p>
              <p className="mt-5 text-5xl font-medium tracking-tighter">{failedJobs}</p>
            </div>
          </div>
          <form action={markAllRead} className="mt-8">
            <button className="rounded-full bg-white px-5 py-3 text-xs font-black uppercase tracking-wider text-zinc-950">
              Mark all read
            </button>
          </form>
        </section>

        <section className="rounded-sm bg-white p-6 lg:col-span-12">
          <p className="text-sm text-zinc-400">Workspace notification trail</p>
          <div className="mt-6 grid gap-3">
            {notifications.map((notification) => (
              <div
                key={notification.id}
                className="grid gap-3 border-t border-zinc-100 py-5 text-sm font-medium md:grid-cols-12"
              >
                <span className="md:col-span-3">{notification.title}</span>
                <span className="text-zinc-600 md:col-span-5">{notification.body}</span>
                <span className="text-zinc-400 md:col-span-2">{notification.read ? "read" : "unread"}</span>
                <span className="text-right text-zinc-400 md:col-span-2">{formatDate(notification.createdAt)}</span>
              </div>
            ))}
            {!notifications.length && (
              <p className="border-t border-zinc-100 py-5 text-sm font-medium text-zinc-500">
                Notifications appear after evidence, AI, report, billing, or collaboration events are persisted.
              </p>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
