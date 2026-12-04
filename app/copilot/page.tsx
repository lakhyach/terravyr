import type { Metadata } from "next";
import { AppShell } from "@/components/saas/AppShell";
import { CopilotConsole } from "@/components/saas/CopilotConsole";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Terravyr Copilot",
  description: "Workspace-aware compliance assistant with executive, compliance, supplier, evidence, risk, and board modes.",
  robots: { index: false, follow: false },
};

export default async function CopilotPage() {
  await requireUser();
  return (
    <AppShell active="/copilot">
      <CopilotConsole />
    </AppShell>
  );
}
