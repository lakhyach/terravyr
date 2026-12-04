import { PublicShell } from "@/components/saas/PublicPages";

export const metadata = {
  alternates: { canonical: "/changelog" },
  title: "Terravyr Prototype Notes",
  description: "A limited summary of the Terravyr portfolio prototype. Not production release notes.",
};

export default function ChangelogPage() {
  return (
    <PublicShell
      eyebrow="Prototype notes"
      title="A snapshot of the project as it stands."
      copy="This page is a high-level portfolio summary, not a complete release history. Implemented code paths are not proof of production deployment, provider connectivity, or customer use."
      hideDepth
    >
      <article className="rounded-sm bg-white p-7">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">4 December 2026 · Portfolio snapshot</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">Supplier evidence workflow prototype</h2>
        <div className="mt-8 grid gap-4">
          {[
            "Public product pages and illustrative workflow scenarios.",
            "Workspace, supplier, plot, evidence, review, and export concepts in the application code.",
            "Integration code paths for configured AI, storage, billing, and webhook providers.",
            "Prototype-specific deployment notes and a customer-validation playbook.",
          ].map((item) => (
            <p key={item} className="border-t border-zinc-100 py-4 text-sm font-medium leading-relaxed text-zinc-600">{item}</p>
          ))}
        </div>
      </article>
      <section className="mt-8 rounded-sm bg-green-950 p-7 text-white">
        <h2 className="text-2xl font-semibold">Current limits</h2>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-green-50/75">
          No production deployment, paying customers, regulatory approval, uptime commitment, or paid subscription service is represented. Use synthetic or redacted data only.
        </p>
      </section>
    </PublicShell>
  );
}
