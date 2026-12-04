"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LiveStream } from "@/hooks/useLiveStream";

const liveDashboardRoutes = new Set([
  "/dashboard",
  "/suppliers",
  "/plots",
  "/evidence",
  "/intelligence",
  "/reports",
  "/activity",
  "/developers",
  "/billing",
  "/admin",
  "/account",
  "/profile",
  "/workspace",
  "/members",
  "/notifications",
  "/account/security",
  "/settings",
]);

export function DashboardLiveRefresh({ intervalMs = 60000 }: { intervalMs?: number }) {
  const pathname = usePathname();
  const router = useRouter();
  const { connected } = LiveStream({ enabled: true });

  useEffect(() => {
    if (!liveDashboardRoutes.has(pathname)) return undefined;
    if (connected) return undefined;
    const refreshVisiblePage = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const intervalId = window.setInterval(refreshVisiblePage, intervalMs);
    window.addEventListener("focus", refreshVisiblePage);
    document.addEventListener("visibilitychange", refreshVisiblePage);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshVisiblePage);
      document.removeEventListener("visibilitychange", refreshVisiblePage);
    };
  }, [connected, intervalMs, pathname, router]);

  return null;
}