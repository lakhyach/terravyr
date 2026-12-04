import type { Metadata } from "next";
import { AppShell, PageHeader } from "@/components/saas/AppShell";
import { SemanticSearch, UploadDropzone } from "@/components/saas/EnterpriseClient";
import { EvidenceWorkspace } from "@/components/saas/ProductState";
import { requireUser } from "@/lib/session";
import { getWorkspaceData } from "@/lib/workspace-data";

export const metadata: Metadata = {
  title: "Evidence Vault",
  description:
    "Upload, search, review, and structure supplier evidence for EUDR readiness, AI extraction, and buyer-facing audit packs.",
  robots: { index: false, follow: false },
};

export default async function EvidencePage() {
  const user = await requireUser();
  const data = await getWorkspaceData(user.workspaceId);

  return (
    <AppShell active="/evidence">
      <PageHeader
        eyebrow="Document intelligence"
        title="Messy supplier records become structured evidence."
        copy="Paste or upload evidence text, run AI extraction, detect missing fields, and add reviewer-ready records to the vault."
      />
      <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
        <p className="text-sm font-semibold text-amber-900">Structured extraction, not validation — reviewer must mark VALIDATED.</p>
        <p className="mt-1 text-xs text-amber-700">AI structures evidence documents with confidence scoring, but does not legally validate them. A human reviewer must explicitly mark a document VALIDATED before it becomes buyer-facing. Confidence is not legal certainty.</p>
      </div>
      <div className="mb-6 grid gap-6 xl:grid-cols-2">
        <UploadDropzone />
        <SemanticSearch />
      </div>
      <EvidenceWorkspace initialDocuments={data.documents} />
    </AppShell>
  );
}
