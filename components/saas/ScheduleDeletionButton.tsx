"use client";

import { useState } from "react";

/**
 * Gates the (irreversible) account-deletion server action behind an explicit
 * two-step confirmation, and shows the scheduled-state as success feedback once
 * a deletion exists. No layout/redesign — only a confirmation + feedback step.
 */
export function ScheduleDeletionButton({
  action,
  scheduledFor,
}: {
  action: () => Promise<void>;
  scheduledFor: Date | string | null;
}) {
  const [confirming, setConfirming] = useState(false);

  if (scheduledFor) {
    const date = new Date(scheduledFor);
    return (
      <div
        role="status"
        className="rounded-sm border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold uppercase tracking-wider text-amber-800"
      >
        Deletion scheduled for{" "}
        {date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })}
      </div>
    );
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="rounded-full border border-red-300 bg-red-50 px-5 py-3 text-xs font-black uppercase tracking-wider text-red-700 transition-all hover:-translate-y-0.5"
      >
        Schedule deletion
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-sm border border-red-300 bg-red-50 p-4">
      <p className="max-w-sm text-xs font-medium leading-relaxed text-red-800">
        This schedules your account for permanent deletion in 30 days. Are you sure you want to continue?
      </p>
      <div className="flex gap-2">
        <form action={action}>
          <button
            type="submit"
            className="rounded-full bg-red-700 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-0.5"
          >
            Confirm deletion
          </button>
        </form>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="rounded-full border border-zinc-300 bg-white px-5 py-2.5 text-xs font-black uppercase tracking-wider text-zinc-700 transition-all hover:-translate-y-0.5"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
