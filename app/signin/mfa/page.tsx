"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export default function MfaChallengePage() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showBackup, setShowBackup] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/mfa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Invalid code. Try again.");
        return;
      }
      router.replace(data.redirect ?? "/dashboard");
    } catch {
      setError("Verification failed. Check your connection.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="cinematic-auth-shell min-h-screen bg-green-950 text-white" data-surface="mfa">
      <div className="flex min-h-screen items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="flex items-center gap-3">
            <ShieldCheck className="size-8 text-green-400" />
            <span className="text-2xl font-medium tracking-tighter">Terravyr</span>
          </div>

          <h1 className="mt-10 text-4xl font-medium leading-none tracking-tighter">
            Two-factor verification
          </h1>
          <p className="mt-4 text-sm font-medium leading-relaxed text-green-50/70">
            {showBackup
              ? "Enter one of your backup codes."
              : "Open your authenticator app and enter the 6-digit code."}
          </p>

          <form onSubmit={handleSubmit} className="mt-10 grid gap-4">
            <label className="text-xs font-black uppercase tracking-[0.18em] text-green-100/50">
              {showBackup ? "Backup code" : "Authenticator code"}
              <input
                type="text"
                inputMode={showBackup ? "text" : "numeric"}
                pattern={showBackup ? undefined : "[0-9]*"}
                maxLength={showBackup ? 12 : 6}
                value={token}
                onChange={(e) => setToken(e.target.value.replace(/\s/g, ""))}
                required
                autoFocus
                autoComplete="one-time-code"
                placeholder={showBackup ? "xxxx-xxxx" : "000000"}
                className="mt-2 w-full rounded-sm border border-white/10 bg-white/10 px-5 py-4 text-center text-xl font-mono font-medium tracking-[0.3em] text-white outline-none placeholder:tracking-normal placeholder:text-white/30"
              />
            </label>

            {error && (
              <p role="alert" className="rounded-sm bg-red-900/40 px-4 py-3 text-sm font-medium text-red-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || token.length < (showBackup ? 8 : 6)}
              className="mt-2 rounded-full bg-white px-6 py-4 text-xs font-black uppercase tracking-wider text-zinc-950 transition-all hover:-translate-y-0.5 disabled:opacity-50"
            >
              {loading ? "Verifying…" : "Verify"}
            </button>
          </form>

          <div className="mt-8 flex flex-col gap-3 text-sm text-green-50/60">
            <button
              type="button"
              onClick={() => { setShowBackup(!showBackup); setToken(""); setError(""); }}
              className="text-left hover:text-white"
            >
              {showBackup ? "← Use authenticator app instead" : "Use a backup code instead →"}
            </button>
            <Link href="/signin" className="hover:text-white">
              ← Back to sign in
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
