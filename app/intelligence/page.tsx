import type { Metadata } from "next";
import { AppShell, MetricCard, PageHeader } from "@/components/saas/AppShell";
import { AIOperationsRibbon } from "@/components/saas/CinematicDataViz";
import { AIIntelligencePanel } from "@/components/saas/EnterpriseIntelligence";
import { IntelligenceConsole, PromptVersionCard, SemanticSearch } from "@/components/saas/EnterpriseClient";
import { requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";

export const metadata: Metadata = {
  title: "AI Operations",
  description:
    "Monitor AI extraction jobs, semantic retrieval, prompt versions, token usage, confidence, and reviewer control.",
  robots: { index: false, follow: false },
};

export default async function IntelligencePage() {
  const user = await requireUser();
  const data = await getWorkspaceData(user.workspaceId);
  const creditPct = Math.round((data.usage.aiCreditsUsed / Math.max(data.usage.aiCreditsLimit, 1)) * 100);
  const promptVersions = new Set(data.aiJobs.map((job) => job.promptVersion).filter(Boolean)).size;

  return (
    <AppShell active="/intelligence">
      <PageHeader
        eyebrow="AI operations"
        title="Extraction infrastructure with cost, confidence, and reviewer control."
        copy="Run AI extraction jobs, monitor progress, track credit usage, and keep every generated claim tied to source evidence."
      />
      <div className="mb-6 grid gap-4 grid-cols-3">
        <MetricCard
          label="AI credits"
          value={`${creditPct}%`}
          detail={`${data.usage.aiCreditsUsed.toLocaleString("en")} credits used this period.`}
          tone="dark"
          href="/billing"
        />
        <MetricCard
          label="Extraction profiles"
          value={promptVersions.toLocaleString("en")}
          detail={
            promptVersions
              ? "Distinct AI extraction profiles used across your workspace jobs."
              : "Extraction profiles appear after AI jobs are queued."
          }
          href="/intelligence"
        />
        <MetricCard
          label="Queue completion"
          value={`${data.metrics.queueCompletionPct}%`}
          detail="AI jobs completed with full confidence, model, and usage records."
          href="/activity"
        />
      </div>
      <div className="mb-6">
        <AIOperationsRibbon jobs={data.aiJobs} usage={data.usage} />
      </div>
      <div className="mb-6">
        <AIIntelligencePanel analytics={data.analytics} />
      </div>
      <div className="mb-6">
        <PromptVersionCard />
      </div>
      <div className="mb-6">
        <SemanticSearch />
      </div>
      <IntelligenceConsole initialJobs={data.aiJobs} />
    </AppShell>
  );
}
