"use client";

import { useEffect } from "react";
import { hasAnalyticsConsent } from "@/components/saas/CookieConsent";

export function PageViewTracker({ surface }: { surface: string }) {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_ANALYTICS_ENABLED !== "true") return;
    // Respect cookie consent: analytics page views are only sent once the
    // visitor has accepted analytics cookies. Strictly necessary cookies are
    // unaffected.
    if (!hasAnalyticsConsent()) return;

    const path = `${window.location.pathname}${window.location.search}`;
    const body = JSON.stringify({
      path,
      surface,
      referrer: document.referrer || undefined,
    });

    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/analytics/pageview", new Blob([body], { type: "application/json" }));
      return;
    }

    fetch("/api/analytics/pageview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => undefined);
  }, [surface]);

  return null;
}
