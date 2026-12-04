"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function WorkflowsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Observability: surface the failure to the console/monitoring with a stable tag.
    console.error("[workflows] route error", error?.digest ?? error?.message ?? error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-zinc-50 px-6">
      <div className="w-full max-w-md rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-amber-50">
          <AlertTriangle className="size-6 text-amber-600" />
        </div>
        <h1 className="text-lg font-semibold text-zinc-900">Workflows are temporarily unavailable</h1>
        <p className="mt-2 text-sm text-zinc-500">
          We couldn&apos;t load the workflow engine. This is usually a transient connectivity issue
          and your data is safe.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-2 rounded-full bg-green-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-800"
          >
            <RotateCcw className="size-4" />
            Try again
          </button>
          <Link
            href="/dashboard"
            className="rounded-full border border-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Back to dashboard
          </Link>
        </div>
        {error?.digest && (
          <p className="mt-4 text-[11px] font-mono text-zinc-400">Ref: {error.digest}</p>
        )}
      </div>
    </div>
  );
}
