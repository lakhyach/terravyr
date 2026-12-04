"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, ExternalLink, Loader2, Send, ShieldCheck } from "lucide-react";

type Question = {
  id: string;
  label: string;
  type: "text" | "textarea" | "number" | "boolean" | "select" | "date" | "file";
  required?: boolean;
  options?: string[];
};

type Section = {
  title: string;
  description?: string;
  questions: Question[];
};

type PortalPayload = {
  portal: {
    id: string;
    supplierName: string;
    supplierEmail: string;
    expiresAt: string;
    questionnaire: { sections: Section[] };
    progress: number;
    status: string;
  };
};

export function PortalSubmissionFormV2({ token }: { token: string }) {
  const [payload, setPayload] = useState<PortalPayload | null>(null);
  const [responses, setResponses] = useState<Record<string, string | number | boolean | string[]>>({});
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError("This supplier link is missing a token. Use the link from your invite email.");
      return;
    }
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/public/portal/${encodeURIComponent(token)}/v2`, { cache: "no-store" });
      if (cancelled) return;
      if (!res.ok) {
        setError("This supplier link is invalid or expired. Ask your buyer to send a new invite.");
        return;
      }
      const data = (await res.json()) as PortalPayload;
      setPayload(data);
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (error) {
    return (
      <div className="rounded-sm border border-red-200 bg-red-50 p-6 text-sm font-medium text-red-700">
        {error}
      </div>
    );
  }
  if (!payload) {
    return (
      <div className="flex items-center gap-3 rounded-sm border border-zinc-200 bg-white p-6 text-sm font-medium text-zinc-500">
        <Loader2 className="size-4 animate-spin" />
        Loading secure supplier form…
      </div>
    );
  }

  if (submitted) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-sm border border-green-300 bg-green-50 p-8 text-sm font-medium text-green-900"
      >
        <div className="flex items-center gap-3">
          <CheckCircle2 className="size-5 text-green-700" />
          <p className="text-base font-medium">Submission received.</p>
        </div>
        <p className="mt-3 leading-relaxed">
          Your buyer has been notified. The submission is now visible in the buyer workspace audit trail.
        </p>
      </motion.div>
    );
  }

  const sections = payload.portal.questionnaire.sections;
  const requiredKeys = sections.flatMap((section) => section.questions.filter((q) => q.required).map((q) => q.id));
  const completed = requiredKeys.filter((id) => {
    const value = responses[id];
    return value !== undefined && value !== "" && value !== null;
  }).length;
  const completion = requiredKeys.length ? Math.round((completed / requiredKeys.length) * 100) : 100;

  async function submit() {
    setSubmitting(true);
    setError(null);
    if (!payload) return;
    const res = await fetch(`/api/public/portal/${encodeURIComponent(token)}/v2`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        responses,
        notes,
        supplier: payload.portal.supplierName,
      }),
    });
    const data = (await res.json()).catch(() => ({}));
    setSubmitting(false);
    if (!res.ok) {
      setError(data.error || "Submission failed. Try again.");
      return;
    }
    setSubmitted(true);
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      className="grid gap-6 rounded-sm border border-zinc-200 bg-white p-6 md:p-8"
    >
      <div className="flex items-center gap-3 rounded-sm bg-green-950 p-4 text-white">
        <ShieldCheck className="size-5 text-green-200" />
        <p className="text-xs font-medium leading-relaxed text-green-50/80">
          Link expires {new Date(payload.portal.expiresAt).toISOString().slice(0, 10)}. Submission is logged in the buyer audit trail.
        </p>
      </div>

      <div className="grid gap-3">
        <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-zinc-400">
          <span>Buyer-defined questionnaire</span>
          <span className="text-zinc-500">{completion}% complete</span>
        </div>
        <div className="h-2 rounded-full bg-zinc-100">
          <div className="h-full rounded-full bg-green-700 transition-all duration-500" style={{ width: `${completion}%` }} />
        </div>
      </div>

      {sections.map((section) => (
        <section key={section.title} className="grid gap-4 rounded-sm border border-zinc-100 bg-zinc-50 p-5">
          <header>
            <h3 className="text-xl font-medium tracking-tighter text-zinc-950">{section.title}</h3>
            {section.description && <p className="mt-1 text-sm font-medium text-zinc-500">{section.description}</p>}
          </header>
          <div className="grid gap-4">
            {section.questions.map((question) => (
              <Field
                key={question.id}
                question={question}
                value={responses[question.id]}
                onChange={(value) => setResponses((current) => ({ ...current, [question.id]: value }))}
              />
            ))}
          </div>
        </section>
      ))}

      <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
        Notes for the buyer
        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={3}
          placeholder="Anything your buyer should know."
          className="rounded-sm border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-950 outline-none"
        />
      </label>

      <div className="flex flex-col gap-3 pt-2 md:flex-row md:items-center md:justify-between">
        <p className="flex items-center gap-2 text-xs font-medium text-zinc-500">
          <ExternalLink className="size-3" /> Sent to {payload.portal.supplierEmail}
        </p>
        <button
          type="submit"
          disabled={submitting || completion < 100}
          className="center-item gap-2 rounded-full bg-green-900 px-6 py-3 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-0.5 disabled:opacity-50"
        >
          {submitting ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          {submitting ? "Submitting" : "Submit to buyer"}
        </button>
      </div>
      {error && <p className="text-sm font-medium text-red-700">{error}</p>}
    </form>
  );
}

function Field({ question, value, onChange }: { question: Question; value: unknown; onChange: (value: string | number | boolean) => void }) {
  return (
    <label className="grid gap-1 text-sm font-medium text-zinc-700">
      <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
        {question.label} {question.required && <span className="text-red-600">*</span>}
      </span>
      {question.type === "textarea" ? (
        <textarea
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onChange(event.target.value)}
          rows={3}
          className="rounded-sm border border-zinc-200 bg-white px-4 py-3 text-sm outline-none"
        />
      ) : question.type === "boolean" ? (
        <select
          value={typeof value === "boolean" ? (value ? "yes" : "no") : ""}
          onChange={(event) => onChange(event.target.value === "yes")}
          className="rounded-sm border border-zinc-200 bg-white px-4 py-3 text-sm outline-none"
        >
          <option value="">Select</option>
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      ) : question.type === "select" ? (
        <select
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onChange(event.target.value)}
          className="rounded-sm border border-zinc-200 bg-white px-4 py-3 text-sm outline-none"
        >
          <option value="">Select</option>
          {(question.options ?? []).map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : question.type === "number" ? (
        <input
          type="number"
          value={typeof value === "number" ? value : ""}
          onChange={(event) => onChange(Number(event.target.value))}
          className="rounded-sm border border-zinc-200 bg-white px-4 py-3 text-sm outline-none"
        />
      ) : question.type === "date" ? (
        <input
          type="date"
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onChange(event.target.value)}
          className="rounded-sm border border-zinc-200 bg-white px-4 py-3 text-sm outline-none"
        />
      ) : (
        <input
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onChange(event.target.value)}
          className="rounded-sm border border-zinc-200 bg-white px-4 py-3 text-sm outline-none"
        />
      )}
    </label>
  );
}