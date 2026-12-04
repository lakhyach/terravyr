"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import Link from "next/link";

type Status = { ok: boolean; text: string } | null;

/** Shared status line: success uses role="status", error uses role="alert"; both
 *  are colour-differentiated and announced to assistive technology. */
function StatusMessage({ status }: { status: Status }) {
  if (!status) return null;
  return (
    <p
      role={status.ok ? "status" : "alert"}
      aria-live={status.ok ? "polite" : "assertive"}
      className={`flex items-start gap-2 text-sm font-medium ${status.ok ? "text-green-700" : "text-red-600"}`}
    >
      {status.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden /> : <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden />}
      {status.text}
    </p>
  );
}

export function PasswordResetRequestForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setLoading(true);
    setStatus(null);
    try {
      const response = await fetch("/api/auth/password-reset/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();
      setStatus(
        response.ok
          ? { ok: true, text: "If that email has an account, a reset link is on its way. Check your inbox and spam folder." }
          : { ok: false, text: data.error || "Reset request failed. Please try again." },
      );
    } catch {
      setStatus({ ok: false, text: "Reset request failed. Check your connection and try again." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-4 rounded-sm bg-white p-6">
      <label className="grid gap-2 text-xs font-black uppercase tracking-[0.18em] text-zinc-400">
        Work email
        <input
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          type="email"
          autoComplete="email"
          aria-label="Work email"
          placeholder="work@email.com"
          className="rounded-sm border border-zinc-100 bg-zinc-50 px-5 py-4 text-sm font-medium text-zinc-950 outline-none"
        />
      </label>
      <button type="button" onClick={submit} disabled={loading} className="rounded-full bg-green-900 px-6 py-3 text-xs font-black uppercase tracking-wider text-white disabled:opacity-50">
        {loading ? "Sending…" : "Send reset link"}
      </button>
      <StatusMessage status={status} />
    </div>
  );
}

export function PasswordResetConfirmForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<Status>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setLoading(true);
    setStatus(null);
    try {
      const response = await fetch("/api/auth/password-reset/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json();
      setStatus(
        response.ok
          ? { ok: true, text: "Password updated. You can sign in now." }
          : { ok: false, text: data.error || "Password reset failed. The link may have expired." },
      );
    } catch {
      setStatus({ ok: false, text: "Password reset failed. Check your connection and try again." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-4 rounded-sm bg-white p-6">
      <label className="grid gap-2 text-xs font-black uppercase tracking-[0.18em] text-zinc-400">
        New password
        <input
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          type="password"
          minLength={10}
          autoComplete="new-password"
          aria-label="New password"
          placeholder="Minimum 10 characters"
          className="rounded-sm border border-zinc-100 bg-zinc-50 px-5 py-4 text-sm font-medium text-zinc-950 outline-none"
        />
      </label>
      <button type="button" onClick={submit} disabled={loading} className="rounded-full bg-green-900 px-6 py-3 text-xs font-black uppercase tracking-wider text-white disabled:opacity-50">
        {loading ? "Updating…" : "Update password"}
      </button>
      <StatusMessage status={status} />
      <Link href="/signin" className="text-sm font-medium text-green-900 underline">
        Sign in
      </Link>
    </div>
  );
}

export function InviteAcceptForm({ token }: { token: string }) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<Status>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!token) {
      setStatus({ ok: false, text: "This invite link is invalid or has expired. Ask your workspace admin to resend it." });
      return;
    }
    setLoading(true);
    setStatus(null);
    try {
      const response = await fetch("/api/invites/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, name, password }),
      });
      const data = await response.json();
      if (response.ok) {
        window.location.href = data.redirectTo || "/dashboard";
        return;
      }
      setStatus({ ok: false, text: data.error || "Invite acceptance failed. The link may have expired." });
    } catch {
      setStatus({ ok: false, text: "Invite acceptance failed. Check your connection and try again." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-4 rounded-sm bg-white p-6">
      <label className="grid gap-2 text-xs font-black uppercase tracking-[0.18em] text-zinc-400">
        Your name
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="name"
          aria-label="Your name"
          placeholder="Your name"
          className="rounded-sm border border-zinc-100 bg-zinc-50 px-5 py-4 text-sm font-medium text-zinc-950 outline-none"
        />
      </label>
      <label className="grid gap-2 text-xs font-black uppercase tracking-[0.18em] text-zinc-400">
        Create password
        <input
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          type="password"
          minLength={10}
          autoComplete="new-password"
          aria-label="Create password"
          placeholder="Minimum 10 characters"
          className="rounded-sm border border-zinc-100 bg-zinc-50 px-5 py-4 text-sm font-medium text-zinc-950 outline-none"
        />
      </label>
      <button type="button" onClick={submit} disabled={loading} className="rounded-full bg-green-900 px-6 py-3 text-xs font-black uppercase tracking-wider text-white disabled:opacity-50">
        {loading ? "Joining…" : "Accept invite"}
      </button>
      <StatusMessage status={status} />
    </div>
  );
}

export function EmailVerifyClient({ token }: { token: string }) {
  const [status, setStatus] = useState<Status>(null);
  const [verifying, setVerifying] = useState(false);
  const [done, setDone] = useState(false);

  async function verify() {
    if (!token) {
      setStatus({ ok: false, text: "This verification link is invalid or has expired. Request a new one from your account settings." });
      setDone(true);
      return;
    }
    setVerifying(true);
    setStatus(null);
    try {
      const response = await fetch("/api/auth/email/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await response.json();
      setStatus(
        response.ok
          ? { ok: true, text: "Email verified. Your account is now confirmed." }
          : { ok: false, text: data.error || "Verification failed. The link may have expired." },
      );
    } catch {
      setStatus({ ok: false, text: "Verification failed. Check your connection and try again." });
    } finally {
      setVerifying(false);
      setDone(true);
    }
  }

  // Auto-verify on arrival from the email link (no extra click required).
  useEffect(() => {
    void verify();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="grid gap-4 rounded-sm bg-white p-6">
      {!done && (
        <p role="status" aria-live="polite" className="text-sm font-medium text-zinc-500">
          {verifying ? "Verifying your email…" : "Preparing verification…"}
        </p>
      )}
      <StatusMessage status={status} />
      {done && !status?.ok && (
        <button type="button" onClick={verify} disabled={verifying} className="rounded-full bg-green-900 px-6 py-3 text-xs font-black uppercase tracking-wider text-white disabled:opacity-50">
          {verifying ? "Verifying…" : "Try again"}
        </button>
      )}
      {status?.ok && (
        <Link href="/signin" className="rounded-full bg-green-900 px-6 py-3 text-center text-xs font-black uppercase tracking-wider text-white">
          Continue to sign in
        </Link>
      )}
    </div>
  );
}
