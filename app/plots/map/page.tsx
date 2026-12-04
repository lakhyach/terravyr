import type { Metadata } from "next";
import { AppShell, PageHeader } from "@/components/saas/AppShell";
import { TraceabilityMap } from "@/components/saas/TraceabilityMap";
import { requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";

export const metadata: Metadata = {
  title: "Geospatial Traceability Map",
  description:
    "Interactive global map of all production plots with deforestation risk overlays, GFW alerts, and polygon boundary visualization.",
  robots: { index: false, follow: false },
};

export default async function PlotsMapPage() {
  const user = await requireUser();
  const data = await getWorkspaceData(user.workspaceId);

  const highRiskPlots = data.plots.filter(
    (p) => p.deforestationRisk === "High" || p.deforestationRisk === "Critical"
  ).length;

  return (
    <AppShell active="/plots" signalModel={data.workspaceSignalModel}>
      <PageHeader
        eyebrow="Geospatial intelligence"
        title="Production plot map with deforestation intelligence."
        copy="Visualise all sourcing plots, their deforestation risk scores from Global Forest Watch, and EUDR-required geolocation data in one interactive map."
        action={
          <a
            href="/plots"
            className="w-fit rounded-full border border-zinc-200 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-zinc-700 transition hover:-translate-y-0.5"
          >
            Plot list
          </a>
        }
      />

      {highRiskPlots > 0 && (
        <div className="mb-6 flex items-center gap-4 rounded-sm border border-orange-200 bg-orange-50 px-5 py-4">
          <div className="size-2 shrink-0 rounded-full bg-orange-500" />
          <p className="text-sm font-medium text-orange-900">
            <strong>{highRiskPlots} plot{highRiskPlots > 1 ? "s" : ""}</strong> with High or Critical deforestation risk detected.
            Review evidence and GFW alerts for these plots before EUDR submission.
          </p>
        </div>
      )}

      <TraceabilityMap
        plots={data.plots}
        suppliers={data.suppliers}
        showDeforestationOverlay
        height="72vh"
      />

      <div className="mt-6 grid gap-4 md:grid-cols-4">
        {[
          { label: "Total plots", value: data.plots.length.toLocaleString("en"), color: "bg-green-950" },
          { label: "With coordinates", value: data.plots.filter((p) => p.latitude && p.longitude).length.toLocaleString("en"), color: "bg-green-950" },
          { label: "High / Critical risk", value: highRiskPlots.toLocaleString("en"), color: "bg-red-950" },
          {
            label: "Hectares mapped",
            value: data.plots.reduce((sum, p) => sum + p.hectares, 0).toLocaleString("en", { maximumFractionDigits: 0 }),
            color: "bg-emerald-950",
          },
        ].map(({ label, value, color }) => (
          <div key={label} className={`rounded-sm ${color} p-5 text-white`}>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] opacity-60">{label}</p>
            <p className="mt-3 text-4xl font-medium tracking-tighter">{value}</p>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
