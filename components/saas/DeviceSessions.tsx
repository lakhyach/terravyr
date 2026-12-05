"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, LogOut, Monitor, Shield, Smartphone, Tablet } from "lucide-react";

type DeviceSession = {
  id: string;
  browser: string;
  os: string;
  deviceType: string;
  ip: string | null;
  country: string | null;
  createdAt: string;
  lastSeenAt: string;
  current: boolean;
};

function DeviceIcon({ type }: { type: string }) {
  if (/mobile/i.test(type)) return <Smartphone className="size-5 text-green-700" />;
  if (/tablet/i.test(type)) return <Tablet className="size-5 text-green-700" />;
  return <Monitor className="size-5 text-green-700" />;
}

function relativeTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

export function DeviceSessions() {
  const [sessions, setSessions] = useState<DeviceSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/security/sessions", { cache: "no-store" });
      if (!res.ok) throw new Error("Could not load active devices.");
      const data = await res.json();
      setSessions(data.sessions ?? []);
      setError("");
    } catch {
      setError("Could not load active devices.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function revoke(id: string) {
    setBusy(id);
    try {
      const res = await fetch(`/api/security/sessions/${id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Revoked from security page" }),
      });
      if (!res.ok) throw new Error();
      setSessions((cur) => cur.filter((s) => s.id !== id));
    } catch {
      setError("Could not revoke that device. Try again.");
    } finally {
      setBusy(null);
    }
  }

  async function logoutAll() {
    setBusy("all");
    try {
      await fetch("/api/auth/signout?scope=all", { method: "POST", headers: { accept: "application/json" } });
      window.location.href = "/signin";
    } catch {
      setBusy(null);
    }
  }

  const current = sessions.find((s) => s.current);
  const others = sessions.filter((s) => !s.current);

  return (
    <section className="rounded-sm bg-white p-6 lg:col-span-12">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-zinc-400">Active devices</p>
          <h2 className="mt-2 text-3xl font-medium tracking-tighter">Device management</h2>
          <p className="mt-2 max-w-2xl text-sm font-medium text-zinc-500">
            Every signed-in device appears here. Revoke any device to end its access immediately —
            its API, dashboard, exports, and realtime updates stop at once.
          </p>
        </div>
        {sessions.length > 1 && (
          <button
            type="button"
            onClick={logoutAll}
            disabled={busy === "all"}
            className="inline-flex items-center gap-2 rounded-full border border-red-300 bg-red-50 px-5 py-3 text-xs font-black uppercase tracking-wider text-red-700 transition-all hover:-translate-y-0.5 disabled:opacity-60"
          >
            {busy === "all" ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4" />}
            Log out all devices
          </button>
        )}
      </div>

      {loading ? (
        <div className="mt-8 flex items-center gap-2 text-sm text-zinc-400">
          <Loader2 className="size-4 animate-spin" /> Loading devices…
        </div>
      ) : error ? (
        <p className="mt-8 text-sm font-medium text-red-600">{error}</p>
      ) : (
        <div className="mt-8 grid gap-3">
          {current && <DeviceRow s={current} busy={busy} onRevoke={revoke} />}
          {others.map((s) => (
            <DeviceRow key={s.id} s={s} busy={busy} onRevoke={revoke} />
          ))}
          {sessions.length === 0 && (
            <p className="border-t border-zinc-100 py-4 text-sm font-medium text-zinc-500">
              No active device sessions recorded.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function DeviceRow({
  s,
  busy,
  onRevoke,
}: {
  s: DeviceSession;
  busy: string | null;
  onRevoke: (id: string) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-sm border border-zinc-100 bg-zinc-50/50 px-5 py-4">
      <div className="flex items-center gap-4">
        <div className="flex size-10 items-center justify-center rounded-lg bg-green-50">
          <DeviceIcon type={s.deviceType} />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold text-zinc-900">
              {s.browser} · {s.os}
            </p>
            {s.current && (
              <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-green-700">
                <Shield className="size-3" /> This device
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-zinc-400">
            {s.deviceType}
            {s.ip ? ` · ${s.ip}` : ""}
            {s.country ? ` · ${s.country}` : ""} · Last active {relativeTime(s.lastSeenAt)}
          </p>
        </div>
      </div>
      {!s.current && (
        <button
          type="button"
          onClick={() => onRevoke(s.id)}
          disabled={busy === s.id}
          className="rounded-full border border-zinc-200 px-4 py-2 text-xs font-bold uppercase tracking-wider text-zinc-700 transition-all hover:border-red-300 hover:text-red-700 disabled:opacity-60"
        >
          {busy === s.id ? "Revoking…" : "Revoke"}
        </button>
      )}
    </div>
  );
}
