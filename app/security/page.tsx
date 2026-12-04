import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PublicCard, PublicShell } from "@/components/saas/PublicPages";

export const metadata: Metadata = {
  title: "Security",
  description:
    "Terravyr security controls for workspace access, evidence provenance, AI governance, tenant isolation, and operational monitoring.",
};

// Security controls implemented in the product. Evidence storage uses an
// S3-compatible provider (Cloudflare R2), consistent with /trust and /dpa.
const controls = [
  ["Access control", "HTTP-only session cookies, workspace-scoped RBAC, API token scopes, and least-privilege product surfaces."],
  ["Evidence provenance", "Every upload, extraction, reviewer action, version, and export is designed to produce an audit trail."],
  ["AI governance", "Prompt versioning, confidence scores, model routing, and reviewer validation prevent unsupported AI claims."],
  ["Data protection", "Tenant isolation, retention policies, export controls, deletion workflows, and DPA preparation are mapped."],
];

export default function SecurityPage() {
  const evidenceSecurityFlow = [
    ["Intake", "Validate file type, size, workspace-scoped storage key, signed URL expiry, and evidence-record ownership."],
    ["Processing", "Run provider-routed AI behind server-side secrets, store prompt versions, and retain reviewer-visible confidence."],
    ["Sharing", "Export governed audit packs and signed webhook events instead of exposing raw storage or cross-tenant records."],
  ];

  const securityFaqs = [
    [
      "How is workspace data isolated between customers?",
      "Every database query, storage path, API token scope, and webhook endpoint is scoped to a workspace identifier. Cross-tenant data access is structurally prevented at the application layer.",
    ],
    [
      "Where is evidence data stored?",
      "Evidence files are stored in Cloudflare R2 (S3-compatible) using workspace-scoped path prefixes and presigned URLs. Files are never proxied through the application server.",
    ],
    [
      "How does Terravyr handle vulnerabilities?",
      "Security issues can be reported via the contact form or directly to security@terravyr.com. We review all reports, respond with a timeline, and publish relevant fixes in the changelog.",
    ],
    [
      "Is session data protected?",
      "Sessions are stored in HTTP-only cookies with SameSite=Lax, signed with a 32+ byte secret. JWT tokens include workspace context and are validated on every authenticated request.",
    ],
    [
      "How are API tokens managed?",
      "API tokens are scoped to specific operation types (suppliers:read, evidence:read, etc.) and stored as hashed values. Tokens can be revoked by workspace administrators at any time.",
    ],
    [
      "What happens if a provider is compromised?",
      "Provider credentials are stored as environment secrets and never in application code or database records. Provider isolation means a single-provider incident does not expose other systems.",
    ],
  ];

  return (
    <PublicShell
      eyebrow="Security"
      title="Built for sensitive supply-chain evidence."
      copy="Terravyr treats supplier identities, plot data, legality records, and environmental claims as business-critical infrastructure."
      hideDepth
    >
      <div className="grid gap-5 md:grid-cols-2">
        {controls.map(([title, body]) => (
          <PublicCard key={title} title={title} body={body} meta="Security" />
        ))}
      </div>
      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-sm text-zinc-400">Evidence security flow</p>
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {evidenceSecurityFlow.map(([title, body]) => (
            <article key={title} className="rounded-sm bg-zinc-50 p-5">
              <h2 className="text-3xl font-medium leading-none tracking-tighter">{title}</h2>
              <p className="mt-5 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Security architecture</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">How evidence infrastructure is hardened.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {[
            ["Tenant isolation", "All records are workspace-scoped at the database query layer. No shared tables, no cross-tenant joins."],
            ["Rate limiting", "Per-IP, per-endpoint, and per-workspace rate limits prevent brute force and automated abuse."],
            ["Webhook signing", "Outbound events use HMAC-SHA256 signatures with timestamp replay protection."],
            ["Signed uploads", "Evidence files use presigned S3/R2 URLs that expire after a short window. Files never transit the app server."],
            ["Hashed credentials", "Passwords are hashed with bcrypt. API tokens are stored as secure hashes. No plaintext secrets in database records."],
            ["Environment secrets", "All provider credentials are injected at runtime through environment variables. No secrets in code, logs, or database tables."],
          ].map(([title, body]) => (
            <article key={title} className="border-t border-zinc-100 pt-5">
              <h3 className="font-medium tracking-tight">{title}</h3>
              <p className="mt-2 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="mt-8 rounded-sm bg-white p-7">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-300">Security FAQ</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">Common security questions.</h2>
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          {securityFaqs.map(([question, answer]) => (
            <article key={question} className="border-t border-zinc-100 pt-6">
              <h3 className="text-lg font-medium leading-tight tracking-tight text-zinc-900">{question}</h3>
              <p className="mt-3 text-sm font-medium leading-relaxed text-zinc-500">{answer}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="mt-8 rounded-sm bg-green-950 p-7 text-white">
        <p className="text-sm text-green-100/60">Report a vulnerability</p>
        <h2 className="mt-6 text-4xl font-medium leading-none tracking-tighter">Responsible disclosure.</h2>
        <p className="mt-5 text-sm font-medium leading-relaxed text-green-50/70">
          If you discover a security vulnerability in Terravyr, please contact security@terravyr.com.
          We review all reports, acknowledge within two business days, and publish relevant fixes in the changelog.
          We do not pursue legal action against good-faith security researchers.
        </p>
        <div className="mt-6 flex flex-wrap gap-4">
          <Link
            href="/contact"
            className="inline-flex items-center gap-2 rounded-full border border-green-700 px-6 py-3 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-1 hover:border-green-500"
          >
            Report a vulnerability <ArrowUpRight className="size-4" />
          </Link>
          <Link
            href="/trust"
            className="inline-flex items-center gap-2 rounded-full border border-green-700 px-6 py-3 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-1 hover:border-green-500"
          >
            Trust center <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
