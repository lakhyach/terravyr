import { PublicShell } from "@/components/saas/PublicPages";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  path: "/status",
  title: "Prototype Status",
  description: "Terravyr is a portfolio-stage prototype. This page does not provide live service health.",
});

export default function StatusPage() {
  return (
    <PublicShell
      eyebrow="Prototype status"
      title="No production service status is published."
      copy="Terravyr is not operating as a production service. The earlier configuration view checked whether environment variables existed; it did not verify that providers were healthy or usable."
      hideDepth
    >
      <section className="rounded-sm bg-white p-7">
        <h2 className="text-2xl font-semibold tracking-tight text-zinc-950">Current status</h2>
        <p className="mt-4 text-sm font-medium leading-relaxed text-zinc-600">
          A Vercel project and deployment configuration have been prepared, but a verified public application deployment and its production database, queue, payments, and email workflows have not been completed. No uptime, incident response, backup, or support commitments are in effect.
        </p>
      </section>
    </PublicShell>
  );
}
