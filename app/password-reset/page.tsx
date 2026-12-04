import { PasswordResetConfirmForm, PasswordResetRequestForm } from "@/components/saas/AuthLifecycleForms";
import { PublicShell } from "@/components/saas/PublicPages";

// Token-bearing page: must never be indexed or appear in search results.
export const metadata = {
  title: "Reset password",
  robots: { index: false, follow: false },
};

export default async function PasswordResetPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  return (
    <PublicShell
      eyebrow="Account recovery"
      title="Recover secure access to the evidence layer."
      copy="Password reset links are time-limited, single-use, and recorded for auditability."
    >
      <div className="mx-auto max-w-xl">
        {token ? <PasswordResetConfirmForm token={token} /> : <PasswordResetRequestForm />}
      </div>
    </PublicShell>
  );
}
