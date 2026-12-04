import type { Metadata } from "next";
import Link from "next/link";
import {
  Bell,
  Building2,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/saas/AppShell";
import { getPrisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { getWorkspaceReadinessSnapshot } from "@/lib/workspace-data";

export const metadata: Metadata = {
  title: "Settings",
  description:
    "Navigate personal, workspace, member, notification, and security settings without duplicating workspace operations.",
  robots: { index: false, follow: false },
};

export default async function SettingsPage() {
  const user = await requireUser();
  const prisma = getPrisma();
  const [
    workspace,
    account,
    unreadNotifications,
    memberships,
    pendingInvites,
    sessions,
    readinessSnapshot,
  ] = await Promise.all([
    prisma.workspace.findUniqueOrThrow({
      where: { id: user.workspaceId },
      include: {
        subscription: true,
        _count: {
          select: { memberships: true, invites: true },
        },
      },
    }),
    prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      include: { accounts: true },
    }),
    prisma.notification.count({ where: { workspaceId: user.workspaceId, read: false } }),
    prisma.membership.count({ where: { workspaceId: user.workspaceId } }),
    prisma.invite.count({ where: { workspaceId: user.workspaceId, status: "pending" } }),
    prisma.session.count({ where: { userId: user.id } }),
    getWorkspaceReadinessSnapshot(user.workspaceId),
  ]);

  const linkedProviders = account.accounts.length || (account.passwordHash ? 1 : 0);
  const planName = workspace.subscription?.plan || "trial";
  const subscriptionStatus = workspace.subscription?.status || "trialing";
  const planLabel = planName === "trial" ? "Free trial" : planName.charAt(0).toUpperCase() + planName.slice(1);
  const statusLabel = subscriptionStatus === "trialing" ? "Active" : subscriptionStatus === "active" ? "Active" : subscriptionStatus === "past_due" ? "Payment due" : subscriptionStatus === "canceled" ? "Canceled" : subscriptionStatus;
  const accountStatus = account.emailVerified ? "Verified" : "Needs verification";
  const headerMetrics = [
    { label: "Account status", value: accountStatus, detail: account.email },
    { label: "Sign-in security", value: `${linkedProviders} method${linkedProviders === 1 ? "" : "s"}`, detail: `${sessions} active session${sessions === 1 ? "" : "s"} · manage in Account` },
    { label: "Workspace health", value: `${readinessSnapshot.readiness}%`, detail: `${readinessSnapshot.supplierCount} suppliers · ${readinessSnapshot.documentCount} evidence` },
    { label: "Active members", value: memberships.toLocaleString("en"), detail: `${pendingInvites} pending invite${pendingInvites === 1 ? "" : "s"}` },
    { label: "Billing state", value: planLabel, detail: statusLabel },
  ];

  const sections = [
    {
      href: "/account",
      label: "Account",
      icon: User,
      detail: account.email,
      meta: user.role,
    },
    {
      href: "/profile",
      label: "Profile",
      icon: User,
      detail: `${account.timezone} · ${account.language}`,
      meta: "Identity",
    },
    {
      href: "/workspace",
      label: "Workspace",
      icon: Building2,
      detail: `${workspace.name} · ${workspace.primaryCrop}`,
        meta: `${planLabel} · ${statusLabel}`,
    },
    {
      href: "/members",
      label: "Members",
      icon: Users,
      detail: `${memberships} active · ${pendingInvites} pending invites`,
      meta: "Team",
    },
    {
      href: "/notifications",
      label: "Notifications",
      icon: Bell,
      detail: `${unreadNotifications} unread signals`,
      meta: "Alerts",
    },
    {
      href: "/account/security",
      label: "Security",
      icon: ShieldCheck,
      detail: `${linkedProviders} linked · ${sessions} session${sessions === 1 ? "" : "s"}`,
      meta: "Auth",
    },
  ];

  return (
    <AppShell active="/settings">
      <section className="settings-command-header rounded-sm border border-green-900 bg-green-950 p-5 text-white md:p-6">
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)] xl:items-end">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-green-200/70">
              Settings
            </p>
            <h1 className="mt-2 text-3xl font-medium tracking-tighter text-white md:text-4xl">
              Control center
            </h1>
            <p className="mt-2 max-w-xl text-sm font-medium leading-relaxed text-green-50/70">
              Account, security, workspace, team, and billing state from the active workspace.
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
            {headerMetrics.map((metric) => (
              <div key={metric.label} className="rounded-sm border border-green-900/60 bg-green-900/30 p-3">
                <p className="text-[9px] font-black uppercase tracking-[0.16em] text-green-200/70">
                  {metric.label}
                </p>
                <p className="mt-2 truncate text-lg font-bold tracking-tight text-white">{metric.value}</p>
                <p className="mt-1 truncate text-[11px] font-medium text-green-50/60">{metric.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {sections.map((section) => {
          const Icon = section.icon;
          return (
            <Link
              key={section.href}
              href={section.href}
              className="settings-control-card group/settings-card relative flex items-start gap-3 overflow-hidden rounded-sm border p-5 transition-all focus-visible:outline-none"
            >
              <span
                className="settings-control-card-icon flex size-9 shrink-0 items-center justify-center rounded-sm border transition-colors"
                aria-hidden="true"
              >
                <Icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="settings-control-card-label text-[10px] font-black uppercase tracking-[0.18em] transition-colors">
                    {section.label}
                  </p>
                  <span className="settings-control-card-meta text-[10px] font-black uppercase tracking-[0.18em] transition-colors">
                    {section.meta}
                  </span>
                </div>
                <p className="settings-control-card-detail mt-2 truncate text-sm font-bold transition-colors">
                  {section.detail}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </AppShell>
  );
}
