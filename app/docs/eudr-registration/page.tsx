import type { Metadata } from "next";
import { PublicShell } from "@/components/saas/PublicPages";
import { ExternalLink, CheckCircle2, AlertCircle, Clock } from "lucide-react";
import Link from "next/link";

export const metadata: Metadata = {
  alternates: { canonical: "/docs/eudr-registration" },
  title: "EUDR TRACES NT Registration Guide",
  description: "Step-by-step guide to registering on TRACES NT and submitting your EU Deforestation Regulation Due Diligence Statement.",
};

const steps = [
  {
    num: "01",
    title: "Create an EU Login Account",
    body: "Go to EU Login (ecas.ec.europa.eu) and create a personal account using your work email address. The account holder must be an authorized representative of your organization.",
    link: { href: "https://ecas.ec.europa.eu/cas/eim/external/register.cgi", label: "Create EU Login Account" },
    time: "15 min",
    status: "required",
  },
  {
    num: "02",
    title: "Register on TRACES NT",
    body: "Once logged into EU Login, navigate to TRACES NT (webgate.ec.europa.eu/tracesnt). Request access as an 'Operator' under the EUDR module. Your account will be reviewed by the EU Commission.",
    link: { href: "https://webgate.ec.europa.eu/tracesnt", label: "Go to TRACES NT" },
    time: "1-3 days approval",
    status: "required",
  },
  {
    num: "03",
    title: "Obtain EORI Number",
    body: "Your organization needs an Economic Operators Registration and Identification (EORI) number. Apply through your national customs authority. For UK operators, use GOV.UK's EORI service. For EU operators, use your national customs portal.",
    link: { href: "https://ec.europa.eu/taxation_customs/dds2/eos/eori_validation.jsp", label: "Validate EORI Number" },
    time: "1-5 business days",
    status: "required",
  },
  {
    num: "04",
    title: "Configure Terravyr API Integration",
    body: "Once your TRACES NT account is approved, generate API credentials from the TRACES NT developer portal. Add these to your Terravyr workspace settings to enable automatic DDS submission.",
    time: "30 min",
    status: "optional",
    fields: ["TRACES_NT_CLIENT_ID", "TRACES_NT_CLIENT_SECRET", "OPERATOR_EORI_NUMBER", "OPERATOR_ADDRESS"],
  },
  {
    num: "05",
    title: "Submit Your First DDS",
    body: "With your workspace evidence at 80%+ readiness, generate a Due Diligence Statement from the Reports page. Terravyr will automatically format it for TRACES NT submission.",
    time: "5 min",
    status: "final",
  },
];

const deadlines = [
  { date: "December 30, 2024", event: "EUDR enters into force (large operators)", status: "past" },
  { date: "June 30, 2025", event: "SME implementation deadline extended", status: "past" },
  { date: "December 30, 2026", event: "Full enforcement — all operators must comply", status: "upcoming" },
];

export default function EudrRegistrationPage() {
  return (
    <PublicShell
      eyebrow="Regulatory Guidance"
      title="EUDR TRACES NT Registration"
      copy="Step-by-step guide to registering on the EU Commission's TRACES NT system and submitting your Due Diligence Statement before the December 30, 2026 deadline."
    >
      {/* Deadline banner */}
      <div className="mb-10 rounded-xl border border-red-200 bg-red-50 p-5">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 size-5 shrink-0 text-red-600" />
          <div>
            <p className="text-sm font-semibold text-red-900">EUDR Enforcement Deadline: December 30, 2026</p>
            <p className="mt-1 text-sm text-red-700">
              All operators placing EUDR-listed commodities on the EU market must submit a Due Diligence Statement (DDS) 
              via TRACES NT before this date. Non-compliance carries penalties of up to 4% of annual EU turnover.
            </p>
          </div>
        </div>
      </div>

      {/* Registration steps */}
      <div className="mb-10 space-y-4">
        <h2 className="text-xl font-semibold text-zinc-900">Registration Steps</h2>
        {steps.map((step) => (
          <div key={step.num} className="rounded-xl border border-zinc-100 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-4">
              <span className="text-2xl font-black text-green-700">{step.num}</span>
              <div className="flex-1">
                <div className="flex items-center gap-3">
                  <h3 className="text-base font-semibold text-zinc-900">{step.title}</h3>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    step.status === "required" ? "bg-red-100 text-red-700" :
                    step.status === "optional" ? "bg-blue-100 text-blue-700" :
                    "bg-green-100 text-green-700"
                  }`}>
                    {step.status}
                  </span>
                </div>
                <p className="mt-2 text-sm text-zinc-600 leading-relaxed">{step.body}</p>

                {step.fields && (
                  <div className="mt-3 rounded-lg bg-zinc-50 p-3">
                    <p className="text-xs font-bold text-zinc-500 mb-2">Required environment variables:</p>
                    {step.fields.map(f => (
                      <code key={f} className="mr-2 rounded bg-zinc-200 px-1.5 py-0.5 text-xs text-zinc-700">{f}</code>
                    ))}
                  </div>
                )}

                <div className="mt-3 flex items-center gap-4">
                  {step.link && (
                    <a
                      href={step.link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-green-700 hover:text-green-800"
                    >
                      {step.link.label}
                      <ExternalLink className="size-3" />
                    </a>
                  )}
                  <span className="flex items-center gap-1 text-xs text-zinc-400">
                    <Clock className="size-3" />
                    {step.time}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Key deadlines */}
      <div className="mb-10">
        <h2 className="mb-4 text-xl font-semibold text-zinc-900">Key Deadlines</h2>
        <div className="space-y-2">
          {deadlines.map((d) => (
            <div key={d.date} className="flex items-center gap-4 rounded-lg border border-zinc-100 bg-white p-4">
              <CheckCircle2 className={`size-5 shrink-0 ${d.status === "past" ? "text-zinc-300" : "text-green-600"}`} />
              <div className="flex-1">
                <p className="text-sm font-medium text-zinc-800">{d.event}</p>
              </div>
              <span className={`text-sm font-semibold ${d.status === "upcoming" ? "text-red-700" : "text-zinc-400"}`}>
                {d.date}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* CTA */}
      <div className="rounded-xl border border-green-200 bg-green-50 p-6">
        <h3 className="text-base font-semibold text-green-900 mb-2">Ready to submit your DDS?</h3>
        <p className="text-sm text-green-700 mb-4">
          Ensure your workspace evidence readiness is above 80% before submitting. 
          Terravyr auto-generates the submission format from your compliance data.
        </p>
        <div className="flex gap-3">
          <Link
            href="/signup"
            className="rounded-lg bg-green-800 px-4 py-2 text-sm font-medium text-white hover:bg-green-900"
          >
            Start free workspace
          </Link>
          <Link
            href="/contact"
            className="rounded-lg border border-green-300 bg-white px-4 py-2 text-sm font-medium text-green-800 hover:bg-green-50"
          >
            Talk to us about TRACES NT
          </Link>
        </div>
      </div>
    </PublicShell>
  );
}
