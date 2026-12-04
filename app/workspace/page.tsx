import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { AppShell, PageHeader } from "@/components/saas/AppShell";
import { getPrisma } from "@/lib/db";
import { hasWorkspaceRole, requireUser } from "@/lib/session";
import { getWorkspaceReadinessSnapshot } from "@/lib/workspace-data";

export const metadata: Metadata = {
  title: "Workspace",
  description:
    "Manage workspace identity, branding, region, data residency, retention policy, and operating controls.",
  robots: { index: false, follow: false },
};

export default async function WorkspacePage() {
  const user = await requireUser();
  const canManage = hasWorkspaceRole(user, ["admin"]);
  const prisma = getPrisma();
  const [workspace, readinessSnapshot] = await Promise.all([
    prisma.workspace.findUniqueOrThrow({
      where: { id: user.workspaceId },
      include: {
        subscription: true,
        _count: {
          select: {
            memberships: true,
            suppliers: true,
            plots: true,
            documents: true,
            reports: true,
          },
        },
      },
    }),
    getWorkspaceReadinessSnapshot(user.workspaceId),
  ]);

  async function updateWorkspace(formData: FormData) {
    "use server";
    const currentUser = await requireUser();
    if (!hasWorkspaceRole(currentUser, ["admin"])) return;
    const tx = getPrisma();
    const name = String(formData.get("name") || "").trim();
    const region = String(formData.get("region") || "").trim();
    const dataRegion = String(formData.get("dataRegion") || "").trim();
    const primaryCrop = String(formData.get("primaryCrop") || "").trim();
    const brandName = String(formData.get("brandName") || "").trim();
    const brandDomain = String(formData.get("brandDomain") || "").trim();
    const retentionPolicy = String(formData.get("retentionPolicy") || "").trim();

    if (name.length < 2 || region.length < 2 || primaryCrop.length < 2 || retentionPolicy.length < 8) return;

    await tx.$transaction([
      tx.workspace.update({
        where: { id: currentUser.workspaceId },
        data: {
          name,
          region,
          dataRegion: dataRegion || null,
          primaryCrop,
          brandName: brandName || null,
          brandDomain: brandDomain || null,
          retentionPolicy,
        },
      }),
      tx.auditLog.create({
        data: {
          workspaceId: currentUser.workspaceId,
          userId: currentUser.id,
          action: "workspace.settings_updated",
          entity: "workspace",
          metadata: { target: name, region, dataRegion },
        },
      }),
    ]);

    revalidatePath("/workspace");
    revalidatePath("/settings");
    revalidatePath("/dashboard");
  }

  const metrics = [
    ["Members", workspace._count.memberships],
    ["Suppliers", workspace._count.suppliers],
    ["Plots", workspace._count.plots],
    ["Evidence", workspace._count.documents],
    ["Reports", workspace._count.reports],
    ["Readiness", `${readinessSnapshot.readiness}%`],
  ];

  return (
    <AppShell active="/workspace">
      <PageHeader
        eyebrow="Workspace"
        title="Workspace controls for regulated trade operations."
        copy="Manage workspace identity, commodity focus, region, branding, and evidence retention policy from one governed destination."
      />
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-sm bg-white p-6 lg:col-span-7">
          <p className="text-sm text-zinc-400">Workspace information</p>
          <form action={updateWorkspace} className="mt-6 grid gap-4">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Workspace name
                <input
                  name="name"
                  defaultValue={workspace.name}
                  disabled={!canManage}
                  className="mt-2 w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-950 outline-none"
                />
              </label>
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Primary commodities
                <input
                  name="primaryCrop"
                  defaultValue={workspace.primaryCrop}
                  disabled={!canManage}
                  className="mt-2 w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-950 outline-none"
                />
              </label>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Operating region
                <input
                  name="region"
                  defaultValue={workspace.region}
                  disabled={!canManage}
                  className="mt-2 w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-950 outline-none"
                />
              </label>
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Data region
                <input
                  name="dataRegion"
                  defaultValue={workspace.dataRegion || workspace.region}
                  disabled={!canManage}
                  className="mt-2 w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-950 outline-none"
                />
              </label>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Brand name
                <input
                  name="brandName"
                  defaultValue={workspace.brandName || workspace.name}
                  disabled={!canManage}
                  className="mt-2 w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-950 outline-none"
                />
              </label>
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Brand domain
                <input
                  name="brandDomain"
                  defaultValue={workspace.brandDomain || ""}
                  disabled={!canManage}
                  placeholder="exports.example"
                  className="mt-2 w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-950 outline-none"
                />
              </label>
            </div>
            <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Retention policy
              <textarea
                name="retentionPolicy"
                defaultValue={workspace.retentionPolicy}
                disabled={!canManage}
                rows={4}
                className="mt-2 w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium leading-relaxed text-zinc-950 outline-none"
              />
            </label>
            {canManage && (
              <button className="mt-2 w-fit rounded-full bg-green-900 px-5 py-3 text-xs font-black uppercase tracking-wider text-white">
                Save workspace
              </button>
            )}
          </form>
        </section>

        <section className="rounded-sm bg-green-950 p-6 text-white lg:col-span-5">
          <p className="text-sm text-green-100/60">Workspace state</p>
          <h2 className="mt-4 text-5xl font-medium tracking-tighter">{workspace.name}</h2>
          <p className="mt-4 text-sm font-medium leading-relaxed text-green-50/70">
            {workspace.primaryCrop} · {workspace.region} · {workspace.subscription?.plan === "trial" || !workspace.subscription ? "Free Trial" : workspace.subscription.plan.charAt(0).toUpperCase() + workspace.subscription.plan.slice(1)} workspace.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-3">
            {metrics.map(([label, value]) => (
              <div key={label} className="rounded-sm bg-white/10 p-4">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-green-100/50">{label}</p>
                <p className="mt-4 text-3xl font-medium tracking-tighter">{value}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
