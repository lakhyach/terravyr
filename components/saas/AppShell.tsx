import { redirect } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Bot,
  CreditCard,
  FileCheck2,
  FileSearch,
  Gauge,
  GitBranch,
  KeyRound,
  LayoutDashboard,
  Map,
  ShieldCheck,
  Sprout,
  Users,
} from "lucide-react";
import { AccountMenu } from "@/components/saas/AccountMenu";
import { DashboardLiveRefresh } from "@/components/saas/DashboardLiveRefresh";
import { CopilotPanel } from "@/components/saas/CopilotPanel";
import { CommandBar } from "@/components/saas/CommandBar";
import { brand } from "@/lib/brand";
import { getPrisma } from "@/lib/db";
import { getSessionUser, hasWorkspaceRole, type SessionUser } from "@/lib/session";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/dashboard", label: "Command", icon: LayoutDashboard, roles: ["viewer"] },
  { href: "/executive", label: "Executive", icon: Gauge, roles: ["viewer"] },
  { href: "/copilot", label: "Copilot", icon: Bot, roles: ["viewer"] },
  { href: "/suppliers", label: "Suppliers", icon: Users, roles: ["analyst"] },
  { href: "/plots", label: "Plots", icon: Map, roles: ["analyst"] },
  { href: "/evidence", label: "Evidence", icon: FileSearch, roles: ["analyst"] },
  { href: "/intelligence", label: "AI Ops", icon: Sprout, roles: ["analyst"] },
  { href: "/risk", label: "Risk", icon: AlertTriangle, roles: ["analyst"] },
  { href: "/workflows", label: "Workflows", icon: GitBranch, roles: ["analyst"] },
  { href: "/dds", label: "DDS / EUDR", icon: FileCheck2, roles: ["analyst"] },
  { href: "/reports", label: "Reports", icon: BarChart3, roles: ["viewer"] },
  { href: "/activity", label: "Activity", icon: Bell, roles: ["viewer"] },
  { href: "/developers", label: "Developers", icon: KeyRound, roles: ["admin"] },
  { href: "/billing", label: "Billing", icon: CreditCard, roles: ["admin"] },
  { href: "/admin", label: "Admin", icon: ShieldCheck, roles: ["admin"] },
] satisfies Array<{
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: SessionUser["role"][];
}>;

export async function AppShell({
  children,
  active,
  signalModel,
}: {
  children: React.ReactNode;
  active: string;
  signalModel?: {
    isDormant: boolean;
    fieldIntensity: number;
    pulseFrequency: number;
    turbulenceLevel: number;
    brightnessModulation: number;
    readiness: number;
    activityVelocity: number;
    riskPressure: number;
    supplierCount?: number;
    plotCount?: number;
    evidenceCount?: number;
    reviewCount?: number;
    auditPackCount?: number;
    exportCount?: number;
    aiThroughput?: number;
    reviewVelocity?: number;
    exportVelocity?: number;
  };
}) {
  const user = await getSessionUser();
  if (!user) redirect("/signin");
  const prisma = getPrisma();
  const visibleNavItems = navItems.filter((item) => hasWorkspaceRole(user, item.roles));
  const unreadNotifications = await prisma.notification.count({
    where: {
      workspaceId: user.workspaceId,
      read: false,
    },
  });

  // Use signal model readiness if provided, otherwise fall back to user.readiness.
  const displayReadiness = signalModel?.readiness ?? user.readiness;

  return (
    <div className="cinematic-app-shell min-h-screen bg-[#f7f8f4] text-zinc-950" data-active={active}>
      <DashboardLiveRefresh />
      <aside className="cinematic-side-rail absolute inset-y-0 left-0 z-40 hidden w-70 border-r border-zinc-200 text-zinc-950 lg:block">
        <div className="cinematic-side-rail-inner flex h-dvh min-h-0 flex-col px-6 py-5 relative z-10">
          <Link href="/" className="inline-flex items-center gap-2 text-3xl font-medium tracking-tighter text-green-950">
            <Image src="/showcase/brand-symbol.svg" alt="" width={36} height={36} priority />
            <span>{brand.name}</span>
          </Link>
          <p className="mt-2 max-w-47.5 text-[11px] font-medium leading-relaxed text-zinc-500">
            Evidence infrastructure for regenerative trade.
          </p>

          <nav className="mt-5 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden pr-1">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = active === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "group flex shrink-0 items-center justify-between rounded-sm px-3 py-2 text-sm font-medium transition-all",
                    isActive
                      ? "bg-green-950 text-white"
                      : "text-zinc-600 hover:bg-green-950/5 hover:text-green-950",
                  )}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="size-4" />
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>

          <details className="cinematic-side-rail-readiness mt-3 shrink-0 rounded-sm border border-zinc-200 bg-white px-3 py-2.5 text-zinc-950 backdrop-blur-xl">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 outline-none">
              <Sprout className="size-4 text-emerald-600" />
              <span className="flex flex-1 items-center justify-between gap-3">
                <span className="text-xs text-zinc-500">Readiness</span>
                <span className="space-font text-2xl tracking-tighter">{displayReadiness}%</span>
              </span>
            </summary>
            <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
              {user.workspaceName} readiness is computed from live supplier, plot, and evidence records.
            </p>
          </details>
        </div>
      </aside>

      <div className="lg:pl-70">
        <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-zinc-200 bg-[#f7f8f4]/90 px-6 text-zinc-950 backdrop-blur-2xl md:px-10">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-zinc-400">
              {user.workspaceName}
            </p>
            <p className="mt-1 text-sm font-medium text-zinc-500">
              {user.workspaceCommodity} · {user.workspaceRegion}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/reports"
              className="hidden rounded-full border border-zinc-300 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wider text-zinc-600 transition-all hover:-translate-y-0.5 hover:border-green-900 hover:text-green-950 md:block"
            >
              Export Pack
            </Link>
            <Link
              href="/activity"
              className="center-item relative size-10 rounded-full border border-zinc-300 bg-white text-zinc-600"
            >
              <Bell className="size-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 center-item size-5 rounded-full bg-emerald-700 text-[10px] font-bold text-white">
                  {Math.min(unreadNotifications, 9)}
                </span>
              )}
              <span className="sr-only">Notifications</span>
            </Link>
            <AccountMenu user={user} />
          </div>
        </header>
        <nav className="sticky top-20 z-20 flex gap-2 overflow-x-auto border-b border-zinc-200 bg-[#f7f8f4]/92 px-6 py-3 backdrop-blur-xl lg:hidden">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "center-item shrink-0 gap-2 rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wider",
                  isActive ? "bg-green-950 text-white" : "border border-zinc-200 bg-white text-zinc-600",
                )}
              >
                <Icon className="size-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <main className="relative z-10 px-6 py-8 md:px-10 lg:py-12">{children}</main>
      </div>
      <CopilotPanel />
      <CommandBar />
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  copy,
  action,
}: {
  eyebrow: string;
  title: string;
  copy: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="cinematic-page-header mb-6 grid gap-3 rounded-sm bg-white/60 px-6 py-5 md:grid-cols-12 md:px-8 md:py-6">
      <div className="cinematic-content md:col-span-8">
        <p className="mb-2 text-[11px] font-black uppercase tracking-[0.18em] text-zinc-400">
          {eyebrow}
        </p>
        <h1 className="max-w-4xl text-2xl font-medium leading-tight tracking-tighter text-zinc-950 md:text-3xl">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm font-medium leading-relaxed text-zinc-500">
          {copy}
        </p>
      </div>
      {action && (
        <div className="cinematic-content flex items-center justify-start md:col-span-4 md:justify-end">
          {action}
        </div>
      )}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  detail,
  tone = "light",
  href,
}: {
  label: string;
  value: string;
  detail: string;
  tone?: "light" | "dark";
  href?: string;
}) {
  const className = cn(
    "block rounded-sm p-5 transition-transform duration-200 ease-out transform-gpu",
    tone === "dark"
      ? "bg-green-950 text-white hover:-translate-y-0.5"
      : "bg-white text-zinc-950 hover:-translate-y-0.5",
  );
  const body = (
    <>
      <p
        className={cn(
          "text-xs font-black uppercase tracking-[0.18em]",
          tone === "dark" ? "text-green-200/70" : "text-zinc-400",
        )}
      >
        {label}
      </p>
      <div className="space-font mt-3 text-3xl font-medium tracking-tighter">
        {value}
      </div>
      <p
        className={cn(
          "mt-2 text-sm font-medium leading-relaxed",
          tone === "dark" ? "text-green-50/70" : "text-zinc-500",
        )}
      >
        {detail}
      </p>
    </>
  );

  if (href) {
    return (
      <Link href={href} className={className}>
        {body}
      </Link>
    );
  }

  return (
    <div className={className}>
      {body}
    </div>
  );
}
