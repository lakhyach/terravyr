"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Check, Loader2, ShieldCheck } from "lucide-react";

type SsoConfig = {
  enabled: boolean;
  provider: "saml" | "oidc";
  metadataUrl: string;
  entityId: string;
  ssoUrl: string;
  certificate: string;
  domains: string[];
};

export function SsoConfigPanel({ initial }: { initial: SsoConfig }) {
  const [config, setConfig] = useState<SsoConfig>(initial);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    setSaved(false);
    const response = await fetch("/api/enterprise/sso", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(config),
    });
    const data = await response.json();
    setSaving(false);
    if (!response.ok) {
      setError(data.error || "SSO save failed.");
      return;
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <motion.section layout className="rounded-sm bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-zinc-400">Enterprise SSO</p>
          <h2 className="mt-2 text-3xl font-medium tracking-tighter">SAML / OIDC configuration</h2>
          <p className="mt-2 max-w-2xl text-sm font-medium text-zinc-500">
            Configure identity-provider metadata for this workspace. Members from the listed email domains
            will be routed to the SSO login flow once enabled.
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-black uppercase tracking-wider ${
            config.enabled ? "bg-green-950 text-white" : "bg-zinc-100 text-zinc-500"
          }`}
        >
          {config.enabled ? "Enabled" : "Disabled"}
        </span>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Field label="Provider">
          <select
            value={config.provider}
            onChange={(e) => setConfig({ ...config, provider: e.target.value as "saml" | "oidc" })}
            className="w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium outline-none"
          >
            <option value="saml">SAML 2.0</option>
            <option value="oidc">OpenID Connect</option>
          </select>
        </Field>
        <Field label="SSO URL">
          <input
            value={config.ssoUrl}
            onChange={(e) => setConfig({ ...config, ssoUrl: e.target.value })}
            className="w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium outline-none"
          />
        </Field>
        <Field label="Entity ID">
          <input
            value={config.entityId}
            onChange={(e) => setConfig({ ...config, entityId: e.target.value })}
            className="w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium outline-none"
          />
        </Field>
        <Field label="Metadata URL">
          <input
            value={config.metadataUrl}
            onChange={(e) => setConfig({ ...config, metadataUrl: e.target.value })}
            className="w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium outline-none"
          />
        </Field>
        <Field label="Email domains (comma-separated)">
          <input
            value={config.domains.join(", ")}
            onChange={(e) =>
              setConfig({ ...config, domains: e.target.value.split(",").map((d) => d.trim()).filter(Boolean) })
            }
            placeholder="acme.com, subsidiary.com"
            className="w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium outline-none"
          />
        </Field>
        <Field label="Certificate (optional)">
          <textarea
            value={config.certificate}
            onChange={(e) => setConfig({ ...config, certificate: e.target.value })}
            rows={3}
            className="w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium outline-none"
          />
        </Field>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm font-medium text-zinc-700">
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
          />
          Enable SSO enforcement
        </label>
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="center-item gap-2 rounded-full bg-green-900 px-5 py-3 text-xs font-black uppercase tracking-wider text-white disabled:opacity-50"
        >
          {saving ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
          {saving ? "Saving" : "Save SSO configuration"}
        </button>
        {saved && <span className="flex items-center gap-2 text-xs font-medium text-green-700"><Check className="size-3" /> Saved</span>}
        {error && <span className="text-xs font-medium text-red-700">{error}</span>}
      </div>
    </motion.section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1 text-xs font-bold uppercase tracking-wider text-zinc-400">
      {label}
      {children}
    </label>
  );
}