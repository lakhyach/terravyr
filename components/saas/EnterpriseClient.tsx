"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { motion } from "framer-motion";
import {
  Activity,
  Check,
  Copy,
  KeyRound,
  Loader2,
  Play,
  Search,
  Send,
  Upload,
  WandSparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

type AiJobRow = {
  id: string;
  type: string;
  model: string;
  promptVersion: string;
  status: string;
  confidence: number;
  cost: string;
  duration: string;
};

type TokenRow = {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  lastUsed: string;
  expiresAt: string | null;
  status: string;
  revokedAt: string | null;
};

type WebhookRow = {
  id: string;
  url: string;
  events: string[];
  status: string;
  lastDelivery: string;
};

function apiErrorMessage(data: unknown, fallback: string) {
  if (!data || typeof data !== "object") return fallback;
  const payload = data as { error?: string; details?: { upgradeHint?: string } };
  return payload.details?.upgradeHint ? `${payload.error || fallback} ${payload.details.upgradeHint}` : payload.error || fallback;
}

function formatTimestamp(iso: string) {
  if (!iso || iso === "Never") return "Never";
  try {
    return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
  } catch {
    return iso;
  }
}

export function IntelligenceConsole({ initialJobs = [] }: { initialJobs?: AiJobRow[] }) {
  const [input, setInput] = useState("");
  const [jobs, setJobs] = useState(initialJobs);
  const [stream, setStream] = useState("");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  async function runJob() {
    setRunning(true);
    setError("");
    setStream("");

    const jobResponse = await fetch("/api/ai/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: input }),
    });
    const jobData = await jobResponse.json();

    if (!jobResponse.ok) {
      setError(apiErrorMessage(jobData, "AI job failed to start."));
      setRunning(false);
      return;
    }

    setJobs((current) => [jobData.job, ...current]);
    const response = await fetch("/api/ai/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: input }),
    });

    if (!response.ok) {
      const data = await response.json();
      setError(apiErrorMessage(data, "Streaming validation failed."));
      setRunning(false);
      return;
    }

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();

    if (reader) {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        setStream((current) => current + decoder.decode(value));
      }
    }

    setRunning(false);
  }

  return (
    <div className="grid gap-6 xl:grid-cols-12">
      <section className="rounded-sm bg-white p-6 xl:col-span-5">
        <p className="text-sm text-zinc-400">Async AI job</p>
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Paste real supplier evidence text to run an auditable extraction job..."
          className="mt-6 min-h-57.5 w-full resize-none rounded-sm border border-zinc-100 bg-zinc-50 p-5 text-sm font-medium leading-relaxed outline-none focus:border-green-900"
        />
        <button
          type="button"
          onClick={runJob}
          disabled={running || input.trim().length < 12}
          className="mt-5 center-item gap-2 rounded-full bg-green-900 px-6 py-3 text-xs font-black uppercase tracking-wider text-white disabled:opacity-50"
        >
          {running ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
          Run job
        </button>
        {error && <p className="mt-4 text-sm font-medium text-red-700">{error}</p>}
      </section>
      <section className="rounded-sm bg-green-950 p-6 text-white xl:col-span-7">
        <p className="text-sm text-green-100/60">Streaming validation</p>
        <h2 className="mt-4 text-5xl font-medium tracking-tighter">
          Extraction with reviewer guardrails.
        </h2>
        <pre className="mt-8 min-h-45 whitespace-pre-wrap rounded-sm bg-white/10 p-5 text-sm leading-relaxed text-green-50/80">
          {stream || "Run a job to stream extraction steps, confidence scoring, missing evidence, and reviewer guardrail notes."}
        </pre>
      </section>
      <section className="rounded-sm bg-white p-6 xl:col-span-12">
        <div className="grid gap-3">
          {jobs.map((job, index) => (
            <motion.div
              key={job.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.03 }}
              className="grid gap-3 border-t border-zinc-100 py-4 text-sm font-medium md:grid-cols-12"
            >
              <span className="text-zinc-300 md:col-span-2">#{job.id.slice(0, 8).toUpperCase()}</span>
              <span className="md:col-span-3">{job.type}</span>
              <span className="text-zinc-500 md:col-span-2">{job.model}</span>
              <span className="text-zinc-500 md:col-span-2">{job.promptVersion}</span>
              <span className="md:col-span-1">{job.status}</span>
              <span className="text-right text-green-800 md:col-span-1">{job.confidence || "--"}%</span>
              <span className="text-right text-zinc-500 md:col-span-1">{job.cost}</span>
            </motion.div>
          ))}
          {!jobs.length && (
            <p className="border-t border-zinc-100 py-4 text-sm font-medium text-zinc-500">
              AI jobs appear here after a real extraction run is created.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

export function DeveloperConsole({
  initialTokens = [],
  initialWebhooks = [],
}: {
  initialTokens?: TokenRow[];
  initialWebhooks?: WebhookRow[];
}) {
  const [tokens, setTokens] = useState(initialTokens);
  const [webhooks, setWebhooks] = useState(initialWebhooks);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [tokenName, setTokenName] = useState("");
  const [expiresInDays, setExpiresInDays] = useState("90");

  async function createToken() {
    setError("");
    const response = await fetch("/api/developers/tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: tokenName || "New integration token",
        expiresInDays: expiresInDays === "never" ? 0 : Number(expiresInDays),
      }),
    });
    const data = await response.json();

    if (!response.ok) {
      setError(apiErrorMessage(data, "Token creation failed."));
      return;
    }

    setTokens((current) => [data.token, ...current]);
    setRevealed(data.secret);
  }

  async function createWebhook(formData: FormData) {
    setError("");
    const url = String(formData.get("url") || "");
    if (!url) return;
    const response = await fetch("/api/developers/webhooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    const data = await response.json();

    if (!response.ok) {
      setError(apiErrorMessage(data, "Webhook creation failed."));
      return;
    }

    setWebhooks((current) => [data.webhook, ...current]);
  }

  return (
    <div className="grid gap-6 xl:grid-cols-12">
      <section className="rounded-sm bg-green-950 p-6 text-white xl:col-span-5">
        <p className="text-sm text-green-100/60">API access</p>
        <h2 className="mt-4 text-5xl font-medium tracking-tighter">
          Scoped tokens for evidence systems.
        </h2>
        <div className="mt-6 grid gap-3">
          <input
            type="text"
            value={tokenName}
            onChange={(e) => setTokenName(e.target.value)}
            placeholder="Token name (e.g. ERP integration)"
            className="rounded-sm bg-white/10 px-4 py-3 text-sm text-white placeholder-green-100/40 outline-none"
          />
          <select
            value={expiresInDays}
            onChange={(e) => setExpiresInDays(e.target.value)}
            className="rounded-sm bg-white/10 px-4 py-3 text-sm text-white outline-none [&>option]:bg-white [&>option]:text-zinc-900"
          >
            <option value="30">Expires in 30 days</option>
            <option value="90">Expires in 90 days</option>
            <option value="180">Expires in 180 days</option>
            <option value="365">Expires in 1 year</option>
            <option value="never">Never expires</option>
          </select>
        </div>
        <button
          type="button"
          onClick={createToken}
          className="mt-6 center-item gap-2 rounded-full bg-white px-6 py-3 text-xs font-black uppercase tracking-wider text-zinc-950"
        >
          <KeyRound className="size-4" />
          Create token
        </button>
        {revealed && (
          <div className="mt-6 rounded-sm bg-white/10 p-4">
            <p className="text-xs uppercase tracking-wider text-green-100/50">Shown once</p>
            <code className="mt-3 block break-all text-sm text-green-100">{revealed}</code>
          </div>
        )}
        {error && <p className="mt-4 text-sm font-medium text-red-200">{error}</p>}
      </section>
      <section className="rounded-sm bg-white p-6 xl:col-span-7">
        <p className="text-sm text-zinc-400">Webhooks</p>
        <form action={createWebhook} className="mt-6 flex flex-col gap-3 md:flex-row">
          <input
            name="url"
            placeholder="https://your-system.example/webhooks/terravyr"
            className="flex-1 rounded-full border border-zinc-100 bg-zinc-50 px-5 py-3 text-sm outline-none"
          />
          <button className="center-item gap-2 rounded-full bg-green-900 px-6 py-3 text-xs font-black uppercase tracking-wider text-white">
            <Send className="size-4" />
            Add endpoint
          </button>
        </form>
      </section>
      <section className="rounded-sm bg-white p-6 xl:col-span-12">
        <TableTitle title="API tokens" />
        {tokens.map((token) => {
          const isExpired = token.expiresAt ? new Date(token.expiresAt) < new Date() : false;
          const isRevoked = token.status === "revoked";

          return (
            <TokenRowItem
              key={token.id}
              token={token}
              isExpired={isExpired}
              isRevoked={isRevoked}
              onRevoke={(id) => setTokens((current) => current.map((item) =>
                item.id === id ? { ...item, status: "revoked", revokedAt: new Date().toISOString() } : item,
              ))}
            />
          );
        })}
        {!tokens.length && <EmptyRow text="No API tokens have been created." />}
      </section>
      <section className="rounded-sm bg-white p-6 xl:col-span-12">
        <TableTitle title="Webhook endpoints" />
        {webhooks.map((webhook) => (
          <Row
            key={webhook.id}
            cells={[webhook.url, webhook.events.join(", "), webhook.status, formatTimestamp(webhook.lastDelivery)]}
          />
        ))}
        {!webhooks.length && <EmptyRow text="No webhook endpoints are registered." />}
      </section>
    </div>
  );
}

export function UploadDropzone() {
  const [files, setFiles] = useState<Array<{ name: string; size: number; status: string }>>([]);

  async function handleFiles(nextFiles: FileList | null) {
    if (!nextFiles) return;
    const fileList = Array.from(nextFiles);
    const accepted = fileList.map((file) => ({
      name: file.name,
      size: file.size,
      status: "Preparing secure upload…",
    }));
    setFiles((current) => [...accepted, ...current]);

    const response = await fetch("/api/uploads/sign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        files: fileList.map((file) => ({
          name: file.name,
          type: file.type || "application/octet-stream",
          size: file.size,
        })),
      }),
    });
    const data = await response.json();

    if (!response.ok) {
      setFiles((current) =>
        current.map((file) =>
          accepted.some((acceptedFile) => acceptedFile.name === file.name && acceptedFile.size === file.size)
            ? { ...file, status: apiErrorMessage(data, "Upload signing failed") }
            : file,
        ),
      );
      return;
    }

    for (const [index, upload] of data.uploads.entries()) {
      const file = fileList[index];
      const uploadResponse = await fetch(upload.url, {
        method: upload.method,
        headers: upload.headers,
        body: file,
      });

      if (!uploadResponse.ok) {
        setFiles((current) =>
          current.map((item) =>
            item.name === file.name && item.size === file.size ? { ...item, status: "Upload failed — please try again" } : item,
          ),
        );
        continue;
      }

      const recordResponse = await fetch("/api/evidence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: file.name,
          type: file.type || "Uploaded evidence",
          storageKey: upload.key,
        }),
      });

      setFiles((current) =>
        current.map((item) =>
          item.name === file.name && item.size === file.size
            ? { ...item, status: recordResponse.ok ? "Uploaded and saved" : "Uploaded, but saving the record failed — please retry" }
            : item,
        ),
      );
    }
  }

  return (
    <div className="rounded-sm bg-white p-6">
      <p className="text-sm text-zinc-400">Upload documents</p>
      <label className="mt-5 flex min-h-45 cursor-pointer flex-col items-center justify-center rounded-sm border border-dashed border-zinc-200 bg-zinc-50 text-center transition hover:border-green-900">
        <Upload className="size-8 text-green-900" />
        <span className="mt-4 text-sm font-medium text-zinc-500">
          Upload evidence PDFs, CSV registers, images, or field notes
        </span>
        <input
          type="file"
          multiple
          className="sr-only"
          onChange={(event) => handleFiles(event.target.files)}
        />
      </label>
      <div className="mt-6 grid gap-3">
        {files.map((file) => (
          <div key={`${file.name}-${file.size}`} className="flex justify-between border-t border-zinc-100 pt-3 text-sm">
            <span>{file.name}</span>
            <span className="text-green-800">{file.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SemanticSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Array<{ item: string; score: number }>>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");

  async function runSearch(value: string) {
    setQuery(value);
    setError("");
    if (!value.trim()) {
      setResults([]);
      return;
    }

    setSearching(true);
    const response = await fetch("/api/search/semantic", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: value }),
    });
    const data = await response.json();
    setSearching(false);

    if (!response.ok) {
      setError(apiErrorMessage(data, "Semantic search failed."));
      setResults([]);
      return;
    }

    setResults(data.results || []);
  }

  return (
    <section className="rounded-sm bg-white p-6">
      <p className="text-sm text-zinc-400">Search evidence</p>
      <label className="mt-5 flex items-center gap-3 rounded-full bg-zinc-50 px-5 py-3 text-sm text-zinc-500">
        <Search className="size-4" />
        <input
          value={query}
          onChange={(event) => runSearch(event.target.value)}
          placeholder="Search evidence meaning: missing transport, legality proof, plot risk..."
          className="w-full bg-transparent outline-none"
        />
      </label>
      <div className="mt-6 grid gap-3">
        {results.map((result) => (
          <p key={`${result.item}-${result.score}`} className="rounded-sm bg-zinc-50 p-4 text-sm font-medium text-zinc-600">
            {result.item} <span className="text-zinc-300">({Math.round(result.score * 100)}% match)</span>
          </p>
        ))}
        {searching && <p className="rounded-sm bg-zinc-50 p-4 text-sm font-medium text-zinc-500">Searching evidence...</p>}
        {error && <p className="rounded-sm bg-red-50 p-4 text-sm font-medium text-red-700">{error}</p>}
        {!query.trim() && (
          <p className="rounded-sm bg-zinc-50 p-4 text-sm font-medium text-zinc-500">
            Search runs against your workspace evidence using Terravyr&apos;s semantic search.
          </p>
        )}
      </div>
    </section>
  );
}

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }}
      className={cn(
        "center-item gap-2 rounded-full px-4 py-2 text-xs font-black uppercase tracking-wider",
        copied ? "bg-green-900 text-white" : "bg-zinc-100 text-zinc-600",
      )}
    >
      {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function TableTitle({ title }: { title: string }) {
  return <h2 className="mb-4 text-4xl font-medium tracking-tighter">{title}</h2>;
}

function TokenRowItem({
  token,
  isExpired,
  isRevoked,
  onRevoke,
}: {
  token: TokenRow;
  isExpired: boolean;
  isRevoked: boolean;
  onRevoke: (id: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function revokeToken() {
    if (isRevoked || busy) return;
    setBusy(true);
    setError("");

    const response = await fetch(`/api/developers/tokens/${token.id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Revoked by admin" }),
    });

    const data = await response.json();
    setBusy(false);

    if (!response.ok) {
      setError(apiErrorMessage(data, "Token revoke failed."));
      return;
    }

    onRevoke(token.id);
  }

  return (
    <div className="grid gap-3 border-t border-zinc-100 py-4 text-sm font-medium md:grid-cols-[1.5fr_1fr_1fr_1fr_1fr_auto]">
      <span>{token.name}</span>
      <span className="text-zinc-500">{token.prefix}</span>
      <span className="text-zinc-500">{token.scopes.join(", ")}</span>
      <span className="text-zinc-500">{formatTimestamp(token.lastUsed)}</span>
      <span className="text-zinc-500">
        {token.expiresAt
          ? isExpired
            ? `Expired ${formatTimestamp(token.expiresAt)}`
            : `Expires ${formatTimestamp(token.expiresAt)}`
          : "Never expires"}
      </span>
      <div className="flex items-center gap-2">
        <span className={cn(
          "rounded-full px-3 py-1 text-[11px] font-semibold uppercase",
          isRevoked ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700",
        )}>
          {isRevoked ? "Revoked" : "Active"}
        </span>
        {!isRevoked ? (
          <button
            type="button"
            onClick={revokeToken}
            disabled={busy}
            className="rounded-full bg-rose-700 px-3 py-1 text-xs font-black uppercase text-white hover:bg-rose-800 disabled:opacity-50"
          >
            {busy ? "Revoking…" : "Revoke"}
          </button>
        ) : null}
      </div>
      {error && <span className="col-span-full text-xs text-red-600">{error}</span>}
    </div>
  );
}

function Row({ cells }: { cells: string[] }) {
  return (
    <div className="grid gap-3 border-t border-zinc-100 py-4 text-sm font-medium md:grid-cols-4">
      {cells.map((cell, index) => (
        <span key={`${cell}-${index}`} className={index > 1 ? "text-zinc-500" : ""}>
          {cell}
        </span>
      ))}
    </div>
  );
}

function EmptyRow({ text }: { text: string }) {
  return <p className="border-t border-zinc-100 py-4 text-sm font-medium text-zinc-500">{text}</p>;
}

export function UsageBars({
  used,
  limit,
  label,
}: {
  used: number;
  limit: number;
  label: string;
}) {
  const pct = Math.round((used / Math.max(limit, 1)) * 100);
  return (
    <div className="rounded-sm bg-white p-6">
      <div className="flex justify-between text-sm font-medium">
        <span>{label}</span>
        <span className="text-zinc-400">{pct}%</span>
      </div>
      <div className="mt-5 h-2 rounded-full bg-zinc-100">
        <div className="h-full rounded-full bg-green-800" style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
      <p className="mt-3 text-xs text-zinc-400">
        {used.toLocaleString("en")} used of {limit.toLocaleString("en")}
      </p>
    </div>
  );
}

export function InlineAction({ label }: { label: string }) {
  // Honest pending state via the form lifecycle — no false "Saved" before the
  // server action resolves. The revalidated page reflects the real result.
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-full bg-white px-4 py-2 text-xs font-black uppercase tracking-wider text-zinc-950 disabled:opacity-50"
    >
      {pending ? "Saving…" : label}
    </button>
  );
}

export function TrustRequestButton() {
  const [requested, setRequested] = useState(false);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
      <input
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        type="email"
        autoComplete="email"
        placeholder="security@company.com"
        className="rounded-full border border-zinc-200 bg-white px-5 py-3 text-sm font-medium outline-none"
      />
      <button
        type="button"
        onClick={async () => {
          setMessage("");
          const response = await fetch("/api/trust/security-pack", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email }),
          });
          const data = await response.json();
          if (!response.ok) {
            setMessage(data.error || "Security pack request failed.");
            return;
          }
          setRequested(true);
          setMessage("Request persisted.");
        }}
        className="center-item gap-2 rounded-full bg-green-900 px-6 py-3 text-xs font-black uppercase tracking-wider text-white"
      >
        <Activity className="size-4" />
        {requested ? "Access Requested" : "Request Security Pack"}
      </button>
      {message && <p className="text-xs font-medium text-zinc-500 sm:col-span-2">{message}</p>}
    </div>
  );
}

export function PromptVersionCard() {
  return (
    <div className="rounded-sm bg-green-950 p-6 text-white">
      <WandSparkles className="size-7 text-green-200" />
      <h3 className="mt-8 text-4xl font-medium tracking-tighter">Prompt versioning</h3>
      <p className="mt-4 text-sm font-medium leading-relaxed text-green-50/70">
        Extraction is versioned by regulation and commodity. Every AI output is recorded with its
        version, confidence score, reviewer status, and usage — so results stay auditable.
      </p>
    </div>
  );
}

export function InviteMemberForm() {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("ANALYST");
  const [message, setMessage] = useState("");

  async function invite() {
    setMessage("");
    const response = await fetch("/api/invites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, role }),
    });
    const data = await response.json();
    setMessage(
      response.ok
        ? data.emailDelivery === "sent"
          ? `Invite sent to ${data.invite.email}.`
          : `Invite created for ${data.invite.email}; email delivery needs attention.`
        : apiErrorMessage(data, "Invite failed."),
    );
  }

  return (
    <div className="mt-6 grid gap-3 rounded-sm bg-white/10 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(8.75rem,auto)] 2xl:grid-cols-[minmax(0,1fr)_9.5rem_auto] 2xl:items-center">
      <input
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        type="email"
        autoComplete="email"
        placeholder="teammate@company.com"
        className="min-w-0 rounded-full border border-white/10 bg-green-950 px-4 py-2 text-sm text-white outline-none placeholder:text-green-100/40 sm:col-span-2 2xl:col-span-1"
      />
      <select
        value={role}
        onChange={(event) => setRole(event.target.value)}
        className="w-full rounded-full border border-white/10 bg-green-950 px-4 py-2 text-sm text-white [&>option]:bg-white [&>option]:text-zinc-900"
      >
        <option value="ADMIN">Admin</option>
        <option value="ANALYST">Analyst</option>
        <option value="VIEWER">Viewer</option>
      </select>
      <button
        type="button"
        onClick={invite}
        className="w-full rounded-full bg-white px-4 py-2 text-xs font-black uppercase tracking-wider text-zinc-950 sm:w-auto 2xl:justify-self-end"
      >
        Invite
      </button>
      {message && <p className="text-xs font-medium text-green-50/70 sm:col-span-2 2xl:col-span-3">{message}</p>}
    </div>
  );
}
