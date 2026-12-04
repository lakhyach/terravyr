import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { AppShell, PageHeader } from "@/components/saas/AppShell";
import { MfaSection } from "@/components/saas/MfaSection";
import { DeviceSessions } from "@/components/saas/DeviceSessions";
import { ScheduleDeletionButton } from "@/components/saas/ScheduleDeletionButton";
import { getPrisma } from "@/lib/db";
import { sendLoggedEmail, sha256 } from "@/lib/lifecycle-email";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Account Security",
  description:
    "Review password reset controls, active sessions, linked providers, API security, and login history.",
  robots: { index: false, follow: false },
};

function formatDate(value?: Date | null) {
  return value ? value.toISOString().slice(0, 10) : "Not recorded";
}

function appBaseUrl() {
  return process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "http://localhost:3000";
}

export default async function AccountSecurityPage() {
  const user = await requireUser();
  const prisma = getPrisma();
  const [account, apiKeys, webhooks, authActivity, mfaCredential, pendingDeletion] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      include: {
        accounts: true,
        sessions: {
          orderBy: { expires: "desc" },
          take: 8,
        },
      },
    }),
    prisma.apiKey.findMany({
      where: { workspaceId: user.workspaceId },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.webhookEndpoint.findMany({
      where: { workspaceId: user.workspaceId },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.auditLog.findMany({
      where: {
        workspaceId: user.workspaceId,
        userId: user.id,
        action: { startsWith: "auth." },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.mfaCredential.findUnique({ where: { userId: user.id } }),
    prisma.accountDeletion.findUnique({ where: { userId: user.id } }),
  ]);

  async function requestPasswordReset() {
    "use server";
    const currentUser = await requireUser();
    const tx = getPrisma();
    const account = await tx.user.findUniqueOrThrow({
      where: { id: currentUser.id },
      select: { email: true },
    });
    const token = crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
    const resetUrl = new URL("/password-reset", appBaseUrl());
    resetUrl.searchParams.set("token", token);

    await tx.$transaction([
      tx.passwordResetToken.create({
        data: {
          email: account.email,
          tokenHash: await sha256(token),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      }),
      tx.auditLog.create({
        data: {
          workspaceId: currentUser.workspaceId,
          userId: currentUser.id,
          action: "security.password_reset_requested",
          entity: "user",
          metadata: { target: account.email },
        },
      }),
    ]);

    const delivery = await sendLoggedEmail({
      workspaceId: currentUser.workspaceId,
      message: {
        to: account.email,
        subject: "Reset your Terravyr password",
        text: `Reset your Terravyr password: ${resetUrl.toString()}`,
        html: `<p>Reset your Terravyr password.</p><p><a href="${resetUrl.toString()}">Reset password</a></p>`,
      },
    });

    if (!delivery.sent) {
      await tx.auditLog.create({
        data: {
          workspaceId: currentUser.workspaceId,
          userId: currentUser.id,
          action: "security.password_reset_email_failed",
          entity: "email",
          metadata: { target: account.email, error: delivery.errorMessage || "Email provider unavailable" },
        },
      });
    }

    revalidatePath("/account/security");
  }

  const providers = account.accounts.length
    ? account.accounts.map((provider) => provider.provider)
    : account.passwordHash
      ? ["password"]
      : ["not configured"];
  const activeWebhooks = webhooks.filter((webhook) => webhook.status === "active").length;

  return (
    <AppShell active="/account/security">
      <PageHeader
        eyebrow="Security"
        title="Account and API security posture."
        copy="Review password controls, sign-in providers, session records, API tokens, webhooks, and authenticated account activity."
      />
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-sm bg-green-950 p-6 text-white lg:col-span-5">
          <p className="text-sm text-green-100/60">Password management</p>
          <h2 className="mt-4 text-5xl font-medium tracking-tighter">Reset controls.</h2>
          <p className="mt-5 text-sm font-medium leading-relaxed text-green-50/70">
            Password reset requests create a one-hour token, email the account owner, and persist the event in the audit log.
          </p>
          <form action={requestPasswordReset} className="mt-8">
            <button className="rounded-full bg-white px-5 py-3 text-xs font-black uppercase tracking-wider text-zinc-950">
              Send reset email
            </button>
          </form>
        </section>

        <section className="rounded-sm bg-white p-6 lg:col-span-7">
          <p className="text-sm text-zinc-400">Security summary</p>
          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {[
              ["Providers", providers.length],
              ["Active sessions", account.sessions.length],
              ["API tokens", apiKeys.length],
              ["Active webhooks", activeWebhooks],
            ].map(([label, value]) => (
              <div key={label} className="rounded-sm bg-zinc-50 p-5">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">{label}</p>
                <p className="mt-5 text-4xl font-medium tracking-tighter">{value}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 grid gap-3">
            <div className="flex justify-between border-t border-zinc-100 py-4 text-sm font-medium">
              <MfaSection mfaEnabled={mfaCredential?.enabled ?? false} />
            </div>
            <div className="flex justify-between border-t border-zinc-100 py-4 text-sm font-medium">
              <span>Session cookie</span>
              <span className="text-zinc-500">HTTP-only signed Terravyr session.</span>
            </div>
          </div>
        </section>

        <section className="rounded-sm bg-white p-6 lg:col-span-6">
          <p className="text-sm text-zinc-400">Linked providers</p>
          <div className="mt-6 grid gap-3">
            {providers.map((provider) => (
              <div key={provider} className="flex justify-between border-t border-zinc-100 py-4 text-sm font-medium">
                <span>{provider === "password" ? "Email & Password" : provider.charAt(0).toUpperCase() + provider.slice(1)}</span>
                <span className="text-zinc-400">linked</span>
              </div>
            ))}
          </div>
        </section>

        <DeviceSessions />

        <section className="rounded-sm bg-white p-6 lg:col-span-6">
          <p className="text-sm text-zinc-400">API security</p>
          <div className="mt-6 grid gap-3">
            {apiKeys.map((apiKey) => (
              <div key={apiKey.id} className="grid gap-2 border-t border-zinc-100 py-4 text-sm font-medium md:grid-cols-3">
                <span>{apiKey.name}</span>
                <span className="text-zinc-500">{apiKey.prefix}</span>
                <span className="text-right text-zinc-400">{formatDate(apiKey.lastUsedAt)}</span>
              </div>
            ))}
            {!apiKeys.length && (
              <p className="border-t border-zinc-100 py-4 text-sm font-medium text-zinc-500">
                No API tokens have been created.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-sm bg-white p-6 lg:col-span-6">
          <p className="text-sm text-zinc-400">Login history</p>
          <div className="mt-6 grid gap-3">
            {authActivity.map((event) => (
              <div key={event.id} className="grid gap-2 border-t border-zinc-100 py-4 text-sm font-medium md:grid-cols-3">
                <span>{event.action === "auth.signin" ? "Signed in" : event.action === "auth.signup" ? "Account created" : event.action === "auth.signout" ? "Signed out" : event.action.split(".").map((s: string) => s.charAt(0).toUpperCase() + s.slice(1)).join(" · ")}</span>
                <span className="text-zinc-500">{event.entity}</span>
                <span className="text-right text-zinc-400">{formatDate(event.createdAt)}</span>
              </div>
            ))}
            {!authActivity.length && (
              <p className="border-t border-zinc-100 py-4 text-sm font-medium text-zinc-500">
                Login events appear after sign-in attempts.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-sm bg-white p-6 lg:col-span-12">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm text-zinc-400">GDPR data portability & deletion</p>
              <h2 className="mt-2 text-3xl font-medium tracking-tighter">Account data and deletion</h2>
              <p className="mt-2 max-w-2xl text-sm font-medium text-zinc-500">
                Export every record this workspace holds about you, or schedule a 30-day account deletion.
                Export downloads are immediate; deletion is reversible for 30 days and then permanent.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a
                href="/api/account/gdpr"
                download
                className="rounded-full border border-zinc-200 bg-white px-5 py-3 text-xs font-black uppercase tracking-wider text-zinc-700 transition-all hover:-translate-y-0.5 hover:border-green-900 hover:text-green-900"
              >
                Download my data
              </a>
              <ScheduleDeletionButton
                action={scheduleAccountDeletion}
                scheduledFor={pendingDeletion?.status === "scheduled" ? pendingDeletion.scheduledFor : null}
              />
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}

async function scheduleAccountDeletion() {
  "use server";
  const { requireUser } = await import("@/lib/session");
  const { revalidatePath } = await import("next/cache");
  const { getPrisma } = await import("@/lib/db");
  const user = await requireUser();
  const prisma = getPrisma();
  const scheduledFor = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await prisma.accountDeletion.upsert({
    where: { userId: user.id },
    create: { userId: user.id, workspaceId: user.workspaceId, status: "scheduled", scheduledFor },
    update: { status: "scheduled", scheduledFor },
  });
  await prisma.auditLog.create({
    data: {
      workspaceId: user.workspaceId,
      userId: user.id,
      action: "gdpr.account_deletion.scheduled",
      entity: "user",
      metadata: { scheduledFor },
    },
  });
  revalidatePath("/account/security");
}
