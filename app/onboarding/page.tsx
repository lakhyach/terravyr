import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Workspace Onboarding",
  description:
    "Configure the first Terravyr evidence corridor with workspace, commodity, origin, and target regulation context.",
  robots: { index: false, follow: false },
};

export default async function OnboardingPage() {
  const user = await requireUser();

  async function completeOnboarding(formData: FormData) {
    "use server";
    const currentUser = await requireUser();
    const prisma = getPrisma();
    const workspace = String(formData.get("workspace") || currentUser.workspaceName).trim();
    const commodity = String(formData.get("commodity") || currentUser.workspaceCommodity).trim();
    const originCountries = String(formData.get("originCountries") || currentUser.workspaceRegion).trim();
    const targetRegulation = String(formData.get("targetRegulation") || "EUDR + Scope 3").trim();

    await withDatabaseRetry(() =>
      prisma.$transaction([
        prisma.workspace.update({
          where: { id: currentUser.workspaceId },
          data: {
            name: workspace,
            primaryCrop: commodity,
            region: originCountries,
          },
        }),
        prisma.notification.create({
          data: {
            workspaceId: currentUser.workspaceId,
            title: "Workspace onboarding completed",
            body: `${targetRegulation} corridor setup is ready for supplier and evidence records.`,
          },
        }),
        prisma.auditLog.create({
          data: {
            workspaceId: currentUser.workspaceId,
            userId: currentUser.id,
            action: "onboarding.completed",
            entity: "workspace",
            metadata: { target: workspace, targetRegulation },
          },
        }),
      ]),
      { label: "onboarding-complete" },
    );

    redirect("/dashboard");
  }

  return (
    <main className="cinematic-auth-shell min-h-screen bg-green-950 text-white" data-surface="onboarding">
      <div className="container mx-auto px-6 py-10 md:px-12">
        <Link href="/" className="text-3xl font-medium tracking-tighter">
          Terravyr
        </Link>
        <div className="mt-20 grid gap-10 lg:grid-cols-12">
          <section className="lg:col-span-5">
            <p className="text-sm text-green-100/60">Onboarding</p>
            <h1 className="mt-5 text-7xl font-medium leading-[0.9] tracking-tighter">
              Configure your first evidence corridor.
            </h1>
            <p className="mt-8 max-w-md text-sm font-medium leading-relaxed text-green-50/70">
              Terravyr begins with one commodity corridor, then expands into supplier
              networks, Scope 3 evidence, and regenerative MRV.
            </p>
          </section>
          <section className="rounded-sm bg-white p-6 text-zinc-950 lg:col-span-7 lg:p-10">
            <form action={completeOnboarding} className="grid gap-5 md:grid-cols-2">
              {[
                ["workspace", "Workspace", user.workspaceName],
                ["commodity", "Commodity", user.workspaceCommodity],
                ["originCountries", "Origin countries", user.workspaceRegion],
                ["targetRegulation", "Target regulation", "EUDR + Scope 3"],
              ].map(([name, label, value]) => (
                <label key={name} className="text-xs font-black uppercase tracking-[0.18em] text-zinc-400">
                  {label}
                  <input
                    name={name}
                    defaultValue={value}
                    className="mt-2 w-full rounded-sm border border-zinc-100 bg-zinc-50 px-5 py-4 text-sm font-medium text-zinc-950 outline-none"
                  />
                </label>
              ))}
              <div className="md:col-span-2">
                <button className="rounded-full bg-green-900 px-7 py-4 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-1">
                  Enter Workspace
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </main>
  );
}
