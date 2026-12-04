"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

/**
 * Root-level error boundary — catches errors in the root layout (app/layout.tsx).
 * Must use <html> and <body> tags because the layout may have failed to render.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Terravyr Global Error]", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-green-950">
        <div className="w-full max-w-md px-6 text-center">
          <div className="mx-auto mb-6 flex size-16 items-center justify-center rounded-full border border-white/10 bg-white/5">
            <AlertTriangle className="size-7 text-red-400" />
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Something went wrong
          </h1>
          <p className="mt-2 text-sm text-green-200/60">
            Terravyr ran into an unexpected problem. Please try again in a moment.
            {error.digest && (
              <span className="mt-1 block font-mono text-xs text-green-200/30">
                Reference: {error.digest}
              </span>
            )}
          </p>

          <button
            onClick={reset}
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-green-600 px-6 py-3 text-sm font-semibold text-white hover:bg-green-500"
          >
            <RefreshCw className="size-4" />
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
