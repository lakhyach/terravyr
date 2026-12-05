import type { Metadata } from "next";
import Link from "next/link";
import { AppShell, PageHeader } from "@/components/saas/AppShell";
import { getPrisma } from "@/lib/db";
import { humanizeAction } from "@/lib/labels";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Account",
  description:
    "Review account ownership, email identity, linked sign-in providers, subscription ownership, and account activity.",
  robots: { index: false, follow: false },
};

function formatDate(value?: Date | null) {
  return value ? value.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : "Not recorded";
}

export default async function AccountPage() {
  const user = await requireUser();
  const prisma = getPrisma();
  const [account, owners, accountActivity] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      include: {
        accounts: true,
        sessions: {
          orderBy: { expires: "desc" },
          take: 5,
        },
        memberships: {
          where: { workspaceId: user.workspaceId },
          include: {
            workspace: {
              include: { subscription: true },
            },
          },
        },
      },
    }),
    prisma.membership.findMany({
      where: { workspaceId: user.workspaceId, role: "OWNER" },
      include: { user: true },
      orderBy: { id: "asc" },
    }),
    prisma.auditLog.findMany({
      where: { workspaceId: user.workspaceId, userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);
  const membership = account.memberships[0];
  const workspace = membership.workspace;
  const subscription = workspace.subscription;
  const providers = account.accounts.length
    ? account.accounts.map((provider) => provider.provider)
    : account.passwordHash
      ? ["password"]
      : ["not configured"];

  return (
    <AppShell active="/account">
      <PageHeader
        eyebrow="Account"
        title="Account ownership and identity."
        copy="Review who owns this login, which providers are linked, and how the account connects to the active workspace."
      />
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-sm bg-white p-6 lg:col-span-5">
          <p className="text-sm text-zinc-400">Identity</p>
          <h2 className="mt-4 text-5xl font-medium tracking-tighter">{account.name || user.name}</h2>
          <div className="mt-8 grid gap-4 text-sm font-medium text-zinc-600">
            <div className="flex justify-between gap-4 border-t border-zinc-100 pt-4">
              <span>Email</span>
              <span className="text-right text-zinc-950">{account.email}</span>
            </div>
            <div className="flex justify-between gap-4 border-t border-zinc-100 pt-4">
              <span>Email verified</span>
              <span className="text-right text-zinc-950">{formatDate(account.emailVerified)}</span>
            </div>
            <div className="flex justify-between gap-4 border-t border-zinc-100 pt-4">
              <span>Workspace role</span>
              <span className="text-right text-zinc-950">{membership.role.charAt(0).toUpperCase() + membership.role.slice(1).toLowerCase()}</span>
            </div>
            <div className="flex justify-between gap-4 border-t border-zinc-100 pt-4">
              <span>Created</span>
              <span className="text-right text-zinc-950">{formatDate(account.createdAt)}</span>
            </div>
          </div>
          <Link
            href="/profile"
            className="mt-8 inline-flex rounded-full bg-green-900 px-5 py-3 text-xs font-black uppercase tracking-wider text-white"
          >
            Edit profile
          </Link>
        </section>

        <section className="rounded-sm bg-green-950 p-6 text-white lg:col-span-7">
          <p className="text-sm text-green-100/60">Subscription ownership</p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="rounded-sm bg-white/10 p-5">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-green-100/50">Workspace</p>
              <p className="mt-5 text-2xl font-medium tracking-tighter">{workspace.name}</p>
            </div>
            <div className="rounded-sm bg-white/10 p-5">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-green-100/50">Plan</p>
              <p className="mt-5 text-2xl font-medium tracking-tighter">
                {subscription?.plan === "trial" || !subscription?.plan ? "Free Trial" : subscription.plan.charAt(0).toUpperCase() + subscription.plan.slice(1)}
              </p>
            </div>
            <div className="rounded-sm bg-white/10 p-5">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-green-100/50">Status</p>
              <p className="mt-5 text-2xl font-medium tracking-tighter">
                {subscription?.status === "trialing" ? "Trial Active" : subscription?.status === "active" ? "Active" : subscription?.status === "past_due" ? "Payment Due" : subscription?.status === "canceled" ? "Canceled" : "Trial Active"}
              </p>
            </div>
          </div>
          <div className="mt-8 rounded-sm bg-white/10 p-5">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-green-100/50">Owners</p>
            <div className="mt-4 grid gap-3">
              {owners.map((owner) => (
                <p key={owner.id} className="text-sm font-medium text-green-50/80">
                  {owner.user.name || owner.user.email} · {owner.user.email}
                </p>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-sm bg-white p-6 lg:col-span-6">
          <p className="text-sm text-zinc-400">Linked providers</p>
          <div className="mt-6 grid gap-3">
            {providers.map((provider) => (
              <div key={provider} className="flex justify-between border-t border-zinc-100 py-4 text-sm font-medium">
                <span>{provider === "password" ? "Email & Password" : provider.charAt(0).toUpperCase() + provider.slice(1)}</span>
                <span className="text-zinc-400">Active</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-sm bg-white p-6 lg:col-span-6">
          <p className="text-sm text-zinc-400">Login history</p>
          <div className="mt-6 grid gap-3">
            {account.sessions.map((session) => (
              <div key={session.id} className="flex justify-between border-t border-zinc-100 py-4 text-sm font-medium">
                <span>{session.id}</span>
                <span className="text-zinc-400">expires {formatDate(session.expires)}</span>
              </div>
            ))}
            {!account.sessions.length && (
              <p className="border-t border-zinc-100 py-4 text-sm font-medium text-zinc-500">
                No login sessions found for this account.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-sm bg-white p-6 lg:col-span-12">
          <p className="text-sm text-zinc-400">Recent account activity</p>
          <div className="mt-6 grid gap-3">
            {accountActivity.map((event) => (
              <div key={event.id} className="grid gap-3 border-t border-zinc-100 py-4 text-sm font-medium md:grid-cols-12">
                <span className="md:col-span-4">{humanizeAction(event.action)}</span>
                <span className="text-zinc-500 md:col-span-4">{event.entity ? event.entity.replace(/_/g, " ").charAt(0).toUpperCase() + event.entity.replace(/_/g, " ").slice(1) : ""}</span>
                <span className="text-right text-zinc-400 md:col-span-4">{formatDate(event.createdAt)}</span>
              </div>
            ))}
            {!accountActivity.length && (
              <p className="border-t border-zinc-100 py-4 text-sm font-medium text-zinc-500">
                Account activity appears after sign-in, profile, security, or workspace actions.
              </p>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
