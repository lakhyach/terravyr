import type { Metadata } from "next";
import { AppShell, PageHeader } from "@/components/saas/AppShell";
import { RiskHeatmap } from "@/components/saas/CinematicDataViz";
import { PlotManager } from "@/components/saas/ProductState";
import { requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";

export const metadata: Metadata = {
  title: "Plots",
  description:
    "Manage supplier plot boundaries, hectares, coordinates, deforestation risk, and evidence status for regulated trade.",
  robots: { index: false, follow: false },
};

export default async function PlotsPage() {
  const user = await requireUser();
  const data = await getWorkspaceData(user.workspaceId);

  return (
    <AppShell active="/plots">
      <PageHeader
        eyebrow="Geolocation"
        title="Plot boundaries with risk context."
        copy="Review production plots, geolocation evidence, crop metadata, and deforestation-risk flags before records enter an audit pack."
      />
      <PlotManager initialPlots={data.plots} suppliers={data.suppliers} />
      <div className="mt-6">
        <RiskHeatmap
          suppliers={data.suppliers}
          plots={data.plots}
          documents={data.documents}
          reports={data.reports}
        />
      </div>
    </AppShell>
  );
}
