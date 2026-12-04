"use client";

import { useState } from "react";
import { CheckCircle, Copy, ShieldCheck, ShieldOff, Eye, EyeOff } from "lucide-react";

type Props = {
  mfaEnabled: boolean;
};

export function MfaSection({ mfaEnabled }: Props) {
  const [phase, setPhase] = useState<"idle" | "setup" | "verify" | "backup" | "disable">("idle");
  const [secret, setSecret] = useState("");
  const [uri, setUri] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  const [copied, setCopied] = useState(false);
  const [enabled, setEnabled] = useState(mfaEnabled);

  async function startSetup() {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/mfa/setup");
      const data = await res.json();
      if (!res.ok) { setError(data?.error || "Setup failed."); return; }
      setSecret(data.secret);
      setUri(data.uri);
      setPhase("setup");
    } catch {
      setError("Setup failed. Try again.");
    } finally {
      setLoading(false);
    }
  }

  async function enableMfa() {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/mfa/enable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: code }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data?.error || "Verification failed."); return; }
      setBackupCodes(data.backupCodes);
      setPhase("backup");
      setEnabled(true);
    } catch {
      setError("Enable failed. Try again.");
    } finally {
      setLoading(false);
    }
  }

  async function disableMfa() {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/mfa/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data?.error || "Disable failed."); return; }
      setEnabled(false);
      setPhase("idle");
      setPassword("");
    } catch {
      setError("Disable failed. Try again.");
    } finally {
      setLoading(false);
    }
  }

  function copyToClipboard(text: string) {
    navigator.clipboard.writeText(text).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (phase === "backup") {
    return (
      <div className="rounded-sm border border-green-200 bg-green-50 p-6">
        <div className="flex items-center gap-2">
          <CheckCircle className="size-5 text-green-700" />
          <p className="font-semibold text-green-900">MFA enabled successfully</p>
        </div>
        <p className="mt-3 text-sm font-medium text-green-800">
          Save these backup codes in a secure location. Each code can be used once if you lose your authenticator.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {backupCodes.map((code) => (
            <code key={code} className="rounded bg-white px-3 py-2 text-sm font-mono text-zinc-900">
              {code}
            </code>
          ))}
        </div>
        <div className="mt-4 flex gap-3">
          <button
            type="button"
            onClick={() => copyToClipboard(backupCodes.join("\n"))}
            className="flex items-center gap-2 rounded-full border border-green-300 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wider text-green-900 hover:bg-green-50"
          >
            <Copy className="size-3.5" />
            {copied ? "Copied!" : "Copy all"}
          </button>
          <button
            type="button"
            onClick={() => setPhase("idle")}
            className="rounded-full bg-green-950 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white"
          >
            Done
          </button>
        </div>
      </div>
    );
  }

  if (phase === "setup") {
    return (
      <div className="rounded-sm border border-zinc-200 p-6">
        <p className="font-semibold text-zinc-950">Set up authenticator app</p>
        <p className="mt-2 text-sm font-medium text-zinc-600">
          Open Google Authenticator, Authy, 1Password, or any TOTP app and add an account using the key below.
        </p>

        <div className="mt-5 rounded-sm bg-zinc-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">Manual entry key</p>
          <div className="mt-2 flex items-center gap-3">
            <code className="flex-1 break-all font-mono text-sm text-zinc-900">
              {showSecret ? secret : secret.replace(/./g, "•")}
            </code>
            <button
              type="button"
              onClick={() => setShowSecret(!showSecret)}
              className="text-zinc-400 hover:text-zinc-700"
            >
              {showSecret ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
            <button
              type="button"
              onClick={() => copyToClipboard(secret)}
              className="text-zinc-400 hover:text-zinc-700"
            >
              <Copy className="size-4" />
            </button>
          </div>
          {copied && <p className="mt-1 text-xs text-green-700">Copied to clipboard</p>}
        </div>

        <p className="mt-5 text-xs font-bold uppercase tracking-wider text-zinc-400">Or open in authenticator app</p>
        <a
          href={uri}
          className="mt-2 inline-flex items-center gap-2 text-sm font-medium text-green-800 underline hover:text-green-950"
        >
          Open otpauth:// link
        </a>

        <div className="mt-6">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">Enter 6-digit code to confirm</p>
          <div className="mt-2 flex gap-3">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              placeholder="000000"
              className="w-32 rounded-sm border border-zinc-200 bg-white px-4 py-3 text-center font-mono text-lg tracking-[0.3em] outline-none"
            />
            <button
              type="button"
              disabled={loading || code.length !== 6}
              onClick={enableMfa}
              className="rounded-full bg-green-950 px-5 py-3 text-xs font-black uppercase tracking-wider text-white disabled:opacity-50"
            >
              {loading ? "Verifying…" : "Activate MFA"}
            </button>
          </div>
          {error && <p className="mt-2 text-sm font-medium text-red-700">{error}</p>}
        </div>

        <button
          type="button"
          onClick={() => setPhase("idle")}
          className="mt-4 text-sm font-medium text-zinc-500 hover:text-zinc-900"
        >
          Cancel
        </button>
      </div>
    );
  }

  if (phase === "disable") {
    return (
      <div className="rounded-sm border border-red-200 bg-red-50 p-6">
        <p className="font-semibold text-red-900">Disable two-factor authentication</p>
        <p className="mt-2 text-sm font-medium text-red-800">
          Disabling MFA reduces your account security. Confirm your password to proceed.
        </p>
        <div className="mt-4 flex gap-3">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
            className="flex-1 rounded-sm border border-red-200 bg-white px-4 py-3 text-sm outline-none"
          />
          <button
            type="button"
            disabled={loading || !password}
            onClick={disableMfa}
            className="rounded-full bg-red-700 px-5 py-3 text-xs font-black uppercase tracking-wider text-white disabled:opacity-50"
          >
            {loading ? "Disabling…" : "Disable MFA"}
          </button>
        </div>
        {error && <p className="mt-2 text-sm font-medium text-red-700">{error}</p>}
        <button
          type="button"
          onClick={() => setPhase("idle")}
          className="mt-4 text-sm font-medium text-zinc-500 hover:text-zinc-900"
        >
          Cancel
        </button>
      </div>
    );
  }

  // idle phase
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        {enabled ? (
          <ShieldCheck className="mt-0.5 size-5 text-green-700" />
        ) : (
          <ShieldOff className="mt-0.5 size-5 text-zinc-400" />
        )}
        <div>
          <p className="text-sm font-semibold text-zinc-950">
            Two-factor authentication
          </p>
          <p className="mt-1 text-xs font-medium text-zinc-500">
            {enabled
              ? "TOTP authenticator app — active"
              : "Not configured. Add an authenticator app to secure your account."}
          </p>
          {error && <p className="mt-1 text-xs font-medium text-red-700">{error}</p>}
        </div>
      </div>
      {enabled ? (
        <button
          type="button"
          onClick={() => setPhase("disable")}
          className="shrink-0 rounded-full border border-red-200 px-4 py-2 text-xs font-bold uppercase tracking-wider text-red-700 hover:bg-red-50"
        >
          Remove
        </button>
      ) : (
        <button
          type="button"
          disabled={loading}
          onClick={startSetup}
          className="shrink-0 rounded-full bg-green-950 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50"
        >
          {loading ? "Loading…" : "Set up"}
        </button>
      )}
    </div>
  );
}
