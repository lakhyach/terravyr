import type { Metadata } from "next";
import { AppShell, PageHeader } from "@/components/saas/AppShell";
import { RiskHeatmap } from "@/components/saas/CinematicDataViz";
import { SupplierManager } from "@/components/saas/ProductState";
import { requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";

export const metadata: Metadata = {
  title: "Suppliers",
  description:
    "Manage supplier identity, evidence completion, risk status, plot coverage, and procurement-ready supplier records.",
  robots: { index: false, follow: false },
};

export default async function SuppliersPage() {
  const user = await requireUser();
  const data = await getWorkspaceData(user.workspaceId);

  return (
    <AppShell active="/suppliers">
      <PageHeader
        eyebrow="Supplier graph"
        title="Every supplier, plot, and proof in motion."
        copy="Invite supplier networks, monitor evidence completion, and keep procurement, sustainability, and compliance teams working from the same source of truth."
      />
      <SupplierManager initialSuppliers={data.suppliers} />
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
