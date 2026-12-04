import type { Metadata } from "next";
import { ShieldAlert } from "lucide-react";
import { PublicShell } from "@/components/saas/PublicPages";

export const metadata: Metadata = {
  title: "Terravyr Prototype Trust Notes",
  description: "Prototype scope and security limitations for Terravyr. No third-party certification or production controls are claimed.",
};

export default function TrustPage() {
  return (
    <PublicShell
      eyebrow="Prototype trust notes"
      title="Security claims are not independently verified."
      copy="This page describes the limits of the Terravyr portfolio prototype. It is not a security certification, audit report, or enterprise assurance pack."
      hideDepth
    >
      <section className="rounded-sm bg-amber-50 p-7 text-amber-950">
        <div className="flex gap-3">
          <ShieldAlert className="mt-1 size-5 shrink-0" />
          <div>
            <h2 className="text-xl font-semibold">Do not enter sensitive data</h2>
            <p className="mt-3 text-sm leading-relaxed">
              The application has not completed a production security review, deployment verification, provider health validation, or operational recovery exercise. Do not use it to store personal data, supplier records, geolocation, trade secrets, or live regulatory evidence.
            </p>
          </div>
        </div>
      </section>
      <section className="mt-8 rounded-sm bg-white p-7">
        <h2 className="text-2xl font-semibold tracking-tight text-zinc-950">What remains before a real-data pilot</h2>
        <ul className="mt-5 list-disc space-y-3 pl-5 text-sm leading-relaxed text-zinc-600">
          <li>Verify tenant isolation, authorization, upload access, and deletion behavior against a production deployment.</li>
          <li>Reconcile the existing database schema and migrations, then exercise backup and restore procedures.</li>
          <li>Configure and validate each external provider actually used by the pilot; code support alone is not a live integration.</li>
          <li>Define incident response, retention, deletion, access review, and support ownership.</li>
          <li>Complete a security review and obtain appropriately reviewed customer contracts and data-processing terms.</li>
        </ul>
        <p className="mt-6 text-sm leading-relaxed text-zinc-600">
          No SOC 2, ISO 27001, GDPR certification, independent penetration test, uptime SLA, or regulatory approval is claimed.
        </p>
      </section>
    </PublicShell>
  );
}
