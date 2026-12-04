import type { Metadata } from "next";
import { AppShell, PageHeader } from "@/components/saas/AppShell";
import { BriefViewer } from "@/components/saas/executive/BriefViewer";
import { requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";
import { buildWorkspaceInsights } from "@/lib/workspace-insights";
import { buildExecutiveBrief, type BriefType, type ExecutiveBrief } from "@/lib/executive-briefing";

export const metadata: Metadata = {
  title: "Executive Briefs",
  description: "Weekly, monthly, quarterly, board, investor, and compliance briefs generated from live workspace intelligence.",
  robots: { index: false, follow: false },
};

const TYPES: BriefType[] = ["weekly", "monthly", "quarterly", "board", "investor", "compliance"];

export default async function ExecutiveBriefsPage() {
  const user = await requireUser();
  const data = await getWorkspaceData(user.workspaceId);
  const insights = buildWorkspaceInsights(data);

  const briefs: Record<string, ExecutiveBrief> = {};
  for (const t of TYPES) briefs[t] = buildExecutiveBrief(t, insights);

  return (
    <AppShell active="/executive">
      <PageHeader
        eyebrow="Executive Brief Center"
        title="Board-ready briefs, generated from live data."
        copy="Every figure is computed deterministically from your workspace via the unified insight layer — no manual reporting, no fabricated numbers."
      />
      <BriefViewer briefs={briefs} />
    </AppShell>
  );
}
