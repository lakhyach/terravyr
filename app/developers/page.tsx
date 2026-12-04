import type { Metadata } from "next";
import { AppShell, PageHeader } from "@/components/saas/AppShell";
import { DeveloperConsole } from "@/components/saas/EnterpriseClient";
import { requireWorkspaceRole } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";

export const metadata: Metadata = {
  alternates: { canonical: "/developers" },
  title: "Developer Console",
  description:
    "Create scoped API tokens, configure signed webhooks, and connect Terravyr evidence state to enterprise systems.",
  robots: { index: false, follow: false },
};

export default async function DevelopersPage() {
  const user = await requireWorkspaceRole(["admin"]);
  const data = await getWorkspaceData(user.workspaceId);

  return (
    <AppShell active="/developers">
      <PageHeader
        eyebrow="Developer platform"
        title="APIs and webhooks for procurement, ERP, and auditor systems."
        copy="Create scoped tokens, register webhooks, and prepare Terravyr evidence events for external workflows without compromising tenant boundaries."
      />
      <DeveloperConsole initialTokens={data.apiTokens} initialWebhooks={data.webhookEndpoints} />
    </AppShell>
  );
}
