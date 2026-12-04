import { InviteAcceptForm } from "@/components/saas/AuthLifecycleForms";
import { PublicShell } from "@/components/saas/PublicPages";

// Token-bearing page: must never be indexed or appear in search results.
export const metadata = {
  title: "Invite",
  robots: { index: false, follow: false },
};

export default async function InvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token = "" } = await searchParams;

  return (
    <PublicShell
      eyebrow="Workspace invite"
      title="Join a Terravyr evidence workspace."
      copy="Invites create a workspace-scoped membership with role-based access and a persistent audit trail."
    >
      <div className="mx-auto max-w-xl">
        <InviteAcceptForm token={token} />
      </div>
    </PublicShell>
  );
}
