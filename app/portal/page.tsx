import type { Metadata } from "next";
import { PublicShell } from "@/components/saas/PublicPages";
import { PortalSubmissionFormV2 } from "@/components/saas/PortalSubmissionFormV2";

export const metadata: Metadata = {
  title: "Terravyr Supplier Portal",
  description: "Secure supplier evidence and compliance submission portal for Terravyr workspaces.",
  robots: { index: false, follow: false },
};

type SearchParams = { [key: string]: string | string[] | undefined };

type Props = {
  searchParams: Promise<SearchParams>;
};

export default async function PortalPage({ searchParams }: Props) {
  const params = await searchParams;
  const tokenRaw = params.token;
  const token = Array.isArray(tokenRaw) ? tokenRaw[0] : tokenRaw;

  return (
    <PublicShell
      eyebrow="Supplier Portal"
      title="Submit evidence to your buyer."
      copy="Your buyer invited you to upload compliance evidence, confirm plot information, and answer a short supplier questionnaire. This secure link is single-use and expires on a defined schedule."
    >
      <div className="mx-auto max-w-2xl">
        <PortalSubmissionFormV2 token={token ?? ""} />
      </div>
    </PublicShell>
  );
}