"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

const STORAGE_KEY = "terravyr_cookie_consent"; // "all" | "essential"
const ANALYTICS_ENABLED = process.env.NEXT_PUBLIC_ANALYTICS_ENABLED === "true";

export function hasAnalyticsConsent(): boolean {
  if (!ANALYTICS_ENABLED || typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "all";
  } catch {
    return false;
  }
}

export function CookieConsent() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!ANALYTICS_ENABLED) return undefined;
    let decided = false;
    try {
      decided = Boolean(window.localStorage.getItem(STORAGE_KEY));
    } catch {
      decided = false;
    }
    if (!decided) setOpen(true);

    // Allow a footer "Cookie preferences" link to reopen the banner.
    const onReopen = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (target && target.closest("[data-cookie-preferences]")) {
        event.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener("click", onReopen);
    return () => document.removeEventListener("click", onReopen);
  }, []);

  const choose = useCallback((value: "all" | "essential") => {
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // storage unavailable — choice simply won't persist
    }
    window.dispatchEvent(new CustomEvent("terravyr:consent", { detail: value }));
    setOpen(false);
  }, []);

  if (!ANALYTICS_ENABLED || !open) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie preferences"
      className="fixed inset-x-0 bottom-0 z-100 border-t border-zinc-200 bg-white/95 px-5 py-4 backdrop-blur-md md:px-8"
    >
      <div className="container mx-auto flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <p className="max-w-2xl text-sm font-medium leading-relaxed text-zinc-600">
          We use strictly necessary cookies to run Terravyr, and optional first-party analytics cookies to measure page
          views and improve the product. We do not use advertising cookies. See our{" "}
          <Link href="/cookies" className="underline">Cookie Policy</Link>.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/cookies"
            className="rounded-full border border-zinc-200 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-zinc-700 transition hover:-translate-y-0.5"
          >
            Manage preferences
          </Link>
          <button
            type="button"
            onClick={() => choose("essential")}
            className="rounded-full border border-zinc-300 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-zinc-800 transition hover:-translate-y-0.5"
          >
            Reject non-essential
          </button>
          <button
            type="button"
            onClick={() => choose("all")}
            className="rounded-full bg-green-900 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white transition hover:-translate-y-0.5"
          >
            Accept all
          </button>
        </div>
      </div>
    </div>
  );
}
