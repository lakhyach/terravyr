import { EmailVerifyClient } from "@/components/saas/AuthLifecycleForms";
import { PublicShell } from "@/components/saas/PublicPages";

// Token-bearing page: must never be indexed or appear in search results.
export const metadata = {
  title: "Verify email",
  robots: { index: false, follow: false },
};

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token = "" } = await searchParams;

  return (
    <PublicShell
      eyebrow="Email verification"
      title="Verify the account behind your evidence workspace."
      copy="Verified emails reduce account-takeover risk and keep audit notifications tied to accountable users."
    >
      <div className="mx-auto max-w-xl">
        <EmailVerifyClient token={token} />
      </div>
    </PublicShell>
  );
}
