"use client";

import { useState, useEffect } from "react";
import { X, CheckCircle2, Circle } from "lucide-react";

type ChecklistItem = {
  id: string;
  label: string;
  done: boolean;
  href?: string;
};

type Props = {
  supplierCount: number;
  plotCount: number;
  documentCount: number;
  memberCount: number;
  reportCount: number;
};

export function OnboardingChecklist({
  supplierCount,
  plotCount,
  documentCount,
  memberCount,
  reportCount,
}: Props) {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const d = localStorage.getItem("terravyr_checklist_dismissed");
    if (d === "true") setDismissed(true);
  }, []);

  const items: ChecklistItem[] = [
    { id: "suppliers", label: "Add 5 or more suppliers", done: supplierCount >= 5, href: "/suppliers" },
    { id: "plots", label: "Import production plot coordinates", done: plotCount > 0, href: "/plots" },
    { id: "docs", label: "Upload first evidence document", done: documentCount > 0, href: "/evidence" },
    { id: "member", label: "Invite a team member", done: memberCount > 1, href: "/admin" },
    { id: "report", label: "Generate your first audit pack", done: reportCount > 0, href: "/reports" },
  ];

  const doneCount = items.filter(i => i.done).length;
  const allDone = doneCount === items.length;

  function dismiss() {
    localStorage.setItem("terravyr_checklist_dismissed", "true");
    setDismissed(true);
  }

  if (dismissed || allDone) return null;

  const pct = Math.round((doneCount / items.length) * 100);

  return (
    <div className="mb-6 overflow-hidden rounded-xl border border-green-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3">
        <div className="flex items-center gap-3">
          <div>
            <p className="text-sm font-semibold text-zinc-900">
              Set up your workspace
              <span className="ml-2 text-xs font-normal text-zinc-400">{doneCount}/{items.length} complete</span>
            </p>
            <div className="mt-1 h-1.5 w-48 overflow-hidden rounded-full bg-zinc-100">
              <div
                className="h-full rounded-full bg-green-600 transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600"
          aria-label="Dismiss checklist"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="grid gap-0 divide-y divide-zinc-50 px-2 py-1">
        {items.map((item) => (
          <a
            key={item.id}
            href={item.done ? undefined : (item.href ?? "#")}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
              item.done ? "cursor-default" : "hover:bg-zinc-50 cursor-pointer"
            }`}
          >
            {item.done ? (
              <CheckCircle2 className="size-4 shrink-0 text-green-600" />
            ) : (
              <Circle className="size-4 shrink-0 text-zinc-300" />
            )}
            <span className={item.done ? "text-zinc-400 line-through" : "text-zinc-700 font-medium"}>
              {item.label}
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}
