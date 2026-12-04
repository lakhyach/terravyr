"use client";

import { useState } from "react";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";

type Props = {
  readiness: number;
  configured: boolean;
};

type SubmitResult = {
  draft?: boolean;
  traceRef?: string | null;
  referenceNumber?: string | null;
  status: string;
  warnings?: string[];
  tracesNtConfigured: boolean;
  receiptUrl?: string | null;
  draftMessage?: string | null;
};

export function DdsReviewActions({ readiness, configured }: Props) {
  const [state, setState] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  async function handleApprove(skipSubmission: boolean) {
    setState("submitting");
    setError(null);

    try {
      const res = await fetch("/api/dds/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skipSubmission }),
      });

      if (!res.ok) {
        const body = await res.json() as { error?: string };
        throw new Error(body.error ?? `HTTP ${res.status}`);
      }

      const data = await res.json() as SubmitResult;
      setResult(data);
      setState("success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
      setState("error");
    }
  }

  if (state === "success" && result) {
    const isDraft = result.draft === true || !result.tracesNtConfigured;
    return (
      <div className={`rounded-xl border p-6 ${isDraft ? "border-amber-200 bg-amber-50" : "border-green-200 bg-green-50"}`}>
        <div className="flex items-start gap-3">
          <CheckCircle2 className={`mt-0.5 size-6 shrink-0 ${isDraft ? "text-amber-600" : "text-green-600"}`} />
          <div>
            <p className={`text-base font-semibold ${isDraft ? "text-amber-900" : "text-green-900"}`}>{isDraft ? "DDS Draft Generated — DRAFT ONLY" : "DDS Submitted Successfully"}</p>
            {isDraft ? (
              <p className="mt-1 text-sm font-bold text-amber-800">DRAFT ONLY — NOT SUBMITTED TO TRACES NT</p>
            ) : result.traceRef ? (
              <p className="mt-1 font-mono text-sm text-green-800">
                TRACES Reference: {result.traceRef}
              </p>
            ) : null}
            <p className={`mt-1 text-sm ${isDraft ? "text-amber-700" : "text-green-700"}`}>
              Status: <span className="font-medium capitalize">{result.status.replace("_", " ")}</span>
              {isDraft && " — no regulatory filing has occurred"}
            </p>
            {result.warnings && result.warnings.length > 0 && (
              <ul className="mt-2 space-y-1">
                {result.warnings.map((w, i) => (
                  <li key={i} className="text-xs text-orange-700">⚠ {w}</li>
                ))}
              </ul>
            )}
            {!isDraft && result.receiptUrl && (
              <a
                href={result.receiptUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-block text-sm font-medium text-green-700 underline"
              >
                View TRACES receipt →
              </a>
            )}
            {isDraft && (
              <p className="mt-2 text-xs text-amber-700">No TRACES receipt exists for drafts. Configure TRACES_NT_CLIENT_ID and TRACES_NT_CLIENT_SECRET to enable live filing.</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-5">
      <h3 className="mb-1 text-sm font-semibold text-zinc-900">Approve & Submit DDS</h3>
      <p className="mb-4 text-sm text-zinc-500">
        By approving, you confirm the narrative above accurately represents your due diligence 
        and authorise submission to TRACES NT.
      </p>

      {state === "error" && error && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3">
          <XCircle className="mt-0.5 size-4 shrink-0 text-red-600" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {confirming && configured && (
        <div role="alertdialog" aria-label="Confirm TRACES NT submission" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-4">
          <p className="text-sm font-semibold text-amber-900">Submit to TRACES NT?</p>
          <p className="mt-1 text-sm text-amber-800">
            This sends your Due Diligence Statement to the EU Commission TRACES NT system. Once submitted, it cannot be undone.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => { setConfirming(false); handleApprove(false); }}
              className="inline-flex items-center gap-2 rounded-lg bg-green-800 px-5 py-2.5 text-sm font-medium text-white hover:bg-green-900"
            >
              <CheckCircle2 className="size-4" /> Confirm submission
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={state === "submitting"}
          onClick={() => (configured ? setConfirming(true) : handleApprove(false))}
          className="inline-flex items-center gap-2 rounded-lg bg-green-800 px-5 py-2.5 text-sm font-medium text-white hover:bg-green-900 disabled:opacity-50"
        >
          {state === "submitting" ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <CheckCircle2 className="size-4" />
          )}
          {configured ? "Approve & Submit to TRACES NT" : "Approve & Save Draft"}
        </button>

        {!configured && (
          <button
            type="button"
            disabled={state === "submitting"}
            onClick={() => handleApprove(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
          >
            Save as Draft Only
          </button>
        )}

        {readiness < 80 && (
          <p className="w-full text-xs text-orange-600 mt-1">
            ⚠ Readiness is {readiness}% — review evidence gaps before final submission.
          </p>
        )}
      </div>
    </div>
  );
}
