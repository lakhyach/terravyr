"use client";

import { useEffect, useState } from "react";
import { X, Sparkles, ArrowRight } from "lucide-react";

type Narrative = {
  headline: string;
  body: string;
  callToAction: string;
};

/**
 * AI Compliance Story Card (DELIGHT 1.4 / feature 9.8)
 * Shows a weekly AI-generated compliance narrative on the dashboard.
 * Fetches from /api/ai/compliance-story (cached 7 days in Redis).
 * Dismissible until the next story is generated.
 */
export function AIComplianceStory() {
  const [narrative, setNarrative] = useState<Narrative | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const key = "terravyr_story_dismissed_at";
    const dismissedAt = localStorage.getItem(key);
    if (dismissedAt) {
      const msAgo = Date.now() - parseInt(dismissedAt, 10);
      // Dismissed for less than 7 days — hide
      if (msAgo < 7 * 24 * 60 * 60 * 1000) {
        setDismissed(true);
        setLoading(false);
        return;
      }
    }

    fetch("/api/ai/compliance-story")
      .then((r) => r.json())
      .then((data: Narrative) => setNarrative(data))
      .catch(() => {/* silently hide if unavailable */})
      .finally(() => setLoading(false));
  }, []);

  function dismiss() {
    localStorage.setItem("terravyr_story_dismissed_at", String(Date.now()));
    setDismissed(true);
  }

  if (loading || dismissed || !narrative) return null;

  return (
    <div className="relative overflow-hidden rounded-xl border border-green-200 bg-linear-to-r from-green-950 to-green-900 px-6 py-5 text-white shadow-sm">
      {/* Dismiss button */}
      <button
        onClick={dismiss}
        className="absolute right-2.5 top-2.5 z-10 flex size-8 items-center justify-center rounded-full text-green-200/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-300"
        aria-label="Dismiss weekly compliance story"
      >
        <X className="size-4" />
      </button>

      <div className="flex items-start gap-4 pr-10">
        {/* AI icon */}
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-green-800">
          <Sparkles className="size-4 text-green-300" />
        </div>

        <div className="min-w-0 flex-1">
          {/* Label */}
          <p className="mb-1 text-[10px] font-black uppercase tracking-widest text-green-400">
            AI Weekly Compliance Story
          </p>

          {/* Headline */}
          <p className="text-sm font-bold leading-snug text-white">
            {narrative.headline}
          </p>

          {/* Body */}
          <p className="mt-1.5 text-xs leading-relaxed text-green-200">
            {narrative.body}
          </p>

          {/* CTA */}
          <a
            href="/reports"
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-green-300 underline-offset-2 hover:underline"
          >
            {narrative.callToAction}
            <ArrowRight className="size-3" />
          </a>
        </div>
      </div>
    </div>
  );
}
