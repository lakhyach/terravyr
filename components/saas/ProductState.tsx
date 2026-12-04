"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, FileSearch, FileUp, Filter, Loader2, Plus, Search, Send, Sparkles } from "lucide-react";
import type { EvidenceRecord, PlotRecord, SupplierRecord } from "@/lib/workspace-data";
import { cn } from "@/lib/utils";
import { humanizeDocType } from "@/lib/labels";

type ExtractionResult = {
  documentId?: string;
  documentType: string;
  supplier: string;
  commodity: string;
  confidence: number;
  summary: string;
  missingEvidence: string[];
  riskAlerts: string[];
  evidenceFields: Array<{ label: string; value: string; status: string }>;
};

function apiErrorMessage(data: unknown, fallback: string) {
  if (!data || typeof data !== "object") return fallback;
  const payload = data as { error?: string; details?: { upgradeHint?: string } };
  return payload.details?.upgradeHint ? `${payload.error || fallback} ${payload.details.upgradeHint}` : payload.error || fallback;
}

export function SupplierManager({ initialSuppliers }: { initialSuppliers: SupplierRecord[] }) {
  const [suppliers, setSuppliers] = useState(initialSuppliers);
  // Keep the list in sync with server data after router.refresh() (realtime updates).
  useEffect(() => {
    setSuppliers(initialSuppliers);
  }, [initialSuppliers]);

  // Realtime: apply an URGENT local update when a supplier event arrives. This is
  // immune to router.refresh()'s low-priority transition being starved by the
  // heavy client runtime (continuous WebGL/animation work). router.refresh() still
  // runs in parallel to refresh KPIs/analytics; whichever lands first is correct.
  useEffect(() => {
    const STATUS_LABELS: Record<string, string> = {
      INVITED: "Invited",
      EVIDENCE_READY: "Evidence ready",
      REVIEW_NEEDED: "Review needed",
      BLOCKED: "Blocked",
    };
    function onRealtime(event: Event) {
      const detail = (event as CustomEvent).detail as { type?: string } | undefined;
      const type = detail?.type ?? "";
      if (!type.startsWith("supplier.")) return;
      fetch("/api/suppliers", { headers: { accept: "application/json" } })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!data || !Array.isArray(data.suppliers)) return;
          setSuppliers((current) => {
            const plotsById = new Map(current.map((s) => [s.id, s.plots]));
            return (data.suppliers as Array<Record<string, unknown>>).map((s) => {
              const id = String(s.id);
              const rawStatus = String(s.status ?? "");
              return {
                id,
                name: String(s.name),
                country: String(s.country),
                commodity: String(s.commodity),
                status: STATUS_LABELS[rawStatus] ?? rawStatus,
                risk: String(s.risk ?? "Unassessed"),
                // Preserve plot count known from the server-rendered list; a new
                // supplier has none yet. router.refresh() reconciles exact counts.
                plots: plotsById.get(id) ?? 0,
                evidence: typeof s.evidencePct === "number" ? s.evidencePct : 0,
                lastUpdate: s.updatedAt ? new Date(String(s.updatedAt)).toISOString().slice(0, 10) : "",
                createdAt: s.createdAt ? String(s.createdAt) : new Date().toISOString(),
                updatedAt: s.updatedAt ? String(s.updatedAt) : new Date().toISOString(),
              };
            });
          });
        })
        .catch(() => {
          /* non-fatal — router.refresh() remains the fallback */
        });
    }
    window.addEventListener("terravyr:realtime", onRealtime);
    return () => window.removeEventListener("terravyr:realtime", onRealtime);
  }, []);
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);
  const [portalOpen, setPortalOpen] = useState(false);
  const [importResult, setImportResult] = useState<{ created: number; errors: number } | null>(null);
  const [importing, setImporting] = useState(false);
  const [portalSent, setPortalSent] = useState<string | null>(null);
  const [portalSending, setPortalSending] = useState(false);
  const [riskFilter, setRiskFilter] = useState("All");
  const [error, setError] = useState("");

  const filteredSuppliers = useMemo(
    () =>
      suppliers.filter((supplier) =>
        `${supplier.name} ${supplier.country} ${supplier.commodity}`
          .toLowerCase()
          .includes(query.toLowerCase()) &&
        (riskFilter === "All" || supplier.risk === riskFilter),
      ),
    [query, riskFilter, suppliers],
  );

  async function addSupplier(formData: FormData) {
    setError("");
    const response = await fetch("/api/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formData.get("name"),
        country: formData.get("country"),
        commodity: formData.get("commodity"),
      }),
    });
    const data = await response.json();

    if (!response.ok) {
      setError(apiErrorMessage(data, "Supplier creation failed."));
      return;
    }

    setSuppliers((current) => [
      {
        id: data.supplier.id,
        name: data.supplier.name,
        country: data.supplier.country,
        commodity: data.supplier.commodity,
        status: "Invited",
        risk: data.supplier.risk,
        plots: 0,
        evidence: data.supplier.evidencePct,
        lastUpdate: new Date(data.supplier.updatedAt).toISOString().slice(0, 10),
        createdAt: data.supplier.createdAt || new Date().toISOString(),
        updatedAt: data.supplier.updatedAt || new Date().toISOString(),
      },
      ...current,
    ]);
    setFormOpen(false);
  }

  async function importCsv(formData: FormData) {
    const file = formData.get("file") as File | null;
    if (!file || !file.name.endsWith(".csv")) {
      setError("Select a .csv file with name, country, and commodity columns.");
      return;
    }
    setImporting(true);
    setError("");
    try {
      const response = await fetch("/api/imports/suppliers/csv", {
        method: "POST",
        headers: { "Content-Type": "text/csv" },
        body: await file.text(),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(apiErrorMessage(data, "CSV import failed."));
        return;
      }
      setImportResult({ created: data.created?.length || 0, errors: data.errors?.length || 0 });
      setImporting(false);
      if (data.created?.length) {
        location.reload();
      }
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "CSV import failed.");
      setImporting(false);
    }
  }

  async function sendPortalInvite(formData: FormData) {
    setPortalSending(true);
    setError("");
    const supplierId = String(formData.get("supplierId") || "") || undefined;
    const supplierName = String(formData.get("supplierName") || "");
    const supplierEmail = String(formData.get("supplierEmail") || "");
    const response = await fetch("/api/supplier-portal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        supplierId: supplierId || undefined,
        supplierName,
        supplierEmail,
        expiresInDays: 14,
      }),
    });
    const data = await response.json();
    setPortalSending(false);
    if (!response.ok) {
      setError(apiErrorMessage(data, "Portal invite failed."));
      return;
    }
    setPortalSent(data.portal?.url || "Invite sent");
  }

  return (
    <div className="grid gap-6">
      <Toolbar
        query={query}
        setQuery={setQuery}
        riskFilter={riskFilter}
        setRiskFilter={setRiskFilter}
        action={
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setCsvOpen((value) => !value)}
              className="center-item gap-2 rounded-full border border-zinc-200 px-5 py-3 text-xs font-black uppercase tracking-wider text-zinc-700"
            >
              <FileUp className="size-4" /> CSV Import
            </button>
            <button
              type="button"
              onClick={() => setPortalOpen((value) => !value)}
              className="center-item gap-2 rounded-full border border-zinc-200 px-5 py-3 text-xs font-black uppercase tracking-wider text-zinc-700"
            >
              <Send className="size-4" /> Supplier Portal
            </button>
            <a
              href="/api/exports/suppliers"
              className="center-item gap-2 rounded-full border border-zinc-200 px-5 py-3 text-xs font-black uppercase tracking-wider text-zinc-700"
            >
              <Download className="size-4" /> Export CSV
            </a>
            <button
              type="button"
              onClick={() => setFormOpen((value) => !value)}
              className="center-item gap-2 rounded-full bg-green-900 px-5 py-3 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-1 hover:bg-green-950"
            >
              <Plus className="size-4" />
              Supplier
            </button>
          </div>
        }
      />

      {csvOpen && (
        <motion.form
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          action={importCsv}
          className="grid gap-4 rounded-sm border border-zinc-200 bg-white p-6"
        >
          <p className="text-sm text-zinc-500">
            Upload a CSV with header row <code className="rounded bg-zinc-100 px-1.5 py-0.5">name,country,commodity</code>.
            Up to 500 rows per import.
          </p>
          <input
            name="file"
            type="file"
            accept=".csv,text/csv"
            className="rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm"
            required
          />
          <div className="flex items-center gap-3">
            <button className="center-item gap-2 rounded-full bg-green-900 px-5 py-3 text-xs font-black uppercase tracking-wider text-white">
              {importing ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />}
              {importing ? "Importing" : "Import Suppliers"}
            </button>
            {importResult && (
              <span className="text-sm font-medium text-zinc-600">
                Created {importResult.created}, errors {importResult.errors}.
              </span>
            )}
          </div>
          {error && <p className="text-sm font-medium text-red-700">{error}</p>}
        </motion.form>
      )}

      {portalOpen && (
        <motion.form
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          action={sendPortalInvite}
          className="grid gap-4 rounded-sm border border-zinc-200 bg-white p-6"
        >
          <p className="text-sm text-zinc-500">
            Send a secure supplier link so they can upload evidence and answer the compliance questionnaire.
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            <select
              name="supplierId"
              className="rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium outline-none"
            >
              <option value="">Optional: link to existing supplier</option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name} · {supplier.country}
                </option>
              ))}
            </select>
            <label className="grid gap-1 text-xs font-bold uppercase tracking-wider text-zinc-400">
              Supplier name
              <input
                name="supplierName"
                required
                className="mt-1 rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium outline-none"
              />
            </label>
            <label className="grid gap-1 text-xs font-bold uppercase tracking-wider text-zinc-400">
              Supplier email
              <input
                name="supplierEmail"
                type="email"
                required
                className="mt-1 rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium outline-none"
              />
            </label>
          </div>
          <div className="flex items-center gap-3">
            <button className="center-item gap-2 rounded-full bg-green-900 px-5 py-3 text-xs font-black uppercase tracking-wider text-white">
              {portalSending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              {portalSending ? "Sending" : "Send Invite"}
            </button>
            {portalSent && (
              <span className="text-sm font-medium text-zinc-600">Invite dispatched. Link: {portalSent}</span>
            )}
          </div>
          {error && <p className="text-sm font-medium text-red-700">{error}</p>}
        </motion.form>
      )}

      {formOpen && (
        <motion.form
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          action={addSupplier}
          className="grid gap-4 rounded-sm bg-white p-6 md:grid-cols-4"
        >
          <Input name="name" label="Supplier name" placeholder="Riverbend Exports" />
          <Input name="country" label="Country" placeholder="India" />
          <Input name="commodity" label="Commodity" placeholder="Coffee" />
          <button className="mt-6 rounded-full bg-zinc-950 px-5 py-3 text-xs font-black uppercase tracking-wider text-white">
            Add supplier
          </button>
          {error && <p className="text-sm font-medium text-red-700 md:col-span-4">{error}</p>}
        </motion.form>
      )}

      <div className="grid gap-3">
        {filteredSuppliers.map((supplier, index) => (
          <motion.article
            key={supplier.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.04 }}
            className="supplier-record-card grid gap-5 rounded-sm bg-white p-5 transition-all hover:-translate-y-1 hover:bg-green-950 hover:text-white md:grid-cols-12 md:items-center"
          >
            <Link
              href={`/suppliers/${supplier.id}`}
              className="md:col-span-4"
            >
              <h3 className="text-2xl font-medium tracking-tighter">
                {supplier.name}
              </h3>
            </Link>
            <div className="text-sm font-medium opacity-70 md:col-span-2">
              {supplier.country}
              <br />
              {supplier.commodity}
            </div>
            <div className="text-sm font-medium md:col-span-2">{supplier.status}</div>
            <div className="md:col-span-2">
              <Progress value={supplier.evidence} />
            </div>
            <div className="text-right text-sm font-bold md:col-span-2">
              {supplier.plots.toLocaleString("en")} plots
            </div>
          </motion.article>
        ))}
        {!filteredSuppliers.length && (
          <EmptyState title="No suppliers yet" body="Create the first supplier record to start building a persistent evidence graph." />
        )}
      </div>
    </div>
  );
}

export function PlotManager({
  initialPlots,
  suppliers,
}: {
  initialPlots: PlotRecord[];
  suppliers: SupplierRecord[];
}) {
  const [plots, setPlots] = useState(initialPlots);
  // Sync with refreshed server data (realtime updates via router.refresh()).
  useEffect(() => {
    setPlots(initialPlots);
  }, [initialPlots]);
  const [selected, setSelected] = useState(initialPlots[0]?.id);
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState("");

  async function addPlot(formData: FormData) {
    setError("");
    const response = await fetch("/api/plots", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        supplierId: formData.get("supplierId"),
        crop: formData.get("crop"),
        latitude: Number(formData.get("latitude")),
        longitude: Number(formData.get("longitude")),
        hectares: Number(formData.get("hectares")),
        deforestationRisk: formData.get("deforestationRisk") || "Unassessed",
        evidenceStatus: "Boundary review",
      }),
    });
    const data = await response.json();

    if (!response.ok) {
      setError(apiErrorMessage(data, "Plot creation failed."));
      return;
    }

    const supplier = suppliers.find((item) => item.id === data.plot.supplierId);
    const next = {
      id: data.plot.id,
      supplierId: data.plot.supplierId,
      supplier: supplier?.name || "Supplier",
      crop: data.plot.crop,
      latitude: data.plot.latitude,
      longitude: data.plot.longitude,
      hectares: data.plot.hectares,
      deforestationRisk: data.plot.deforestationRisk,
      evidence: data.plot.evidenceStatus,
      createdAt: data.plot.createdAt || new Date().toISOString(),
      updatedAt: data.plot.updatedAt || new Date().toISOString(),
    };
    setPlots((current) => [next, ...current]);
    setSelected(next.id);
    setFormOpen(false);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="cinematic-visual-panel relative min-h-[540px] overflow-hidden rounded-sm bg-green-950 lg:col-span-7">
        <div className="absolute inset-0 bg-gradient-to-tr from-green-950 via-green-950/55 to-transparent" />
        <div className="relative z-10 h-full p-8">
          <button
            type="button"
            onClick={() => setFormOpen((value) => !value)}
            className="rounded-full bg-white px-5 py-3 text-xs font-black uppercase tracking-wider text-zinc-950"
          >
            Add Plot
          </button>
          <AnimatePresence>
            {formOpen &&
              plots.map((plot, index) => (
                <motion.button
                  key={plot.id}
                  type="button"
                  initial={{ opacity: 0, scale: 0.72 }}
                  animate={{ opacity: 1, scale: selected === plot.id ? 1.16 : 1 }}
                  exit={{ opacity: 0, scale: 0.72 }}
                  transition={{ delay: index * 0.04, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  onClick={() => setSelected(plot.id)}
                  className={cn(
                    "absolute center-item size-12 rounded-full border text-xs font-black",
                    selected === plot.id
                      ? "border-green-100 bg-green-200/20 text-white shadow-[0_0_28px_rgba(216,245,156,0.38)] ring-1 ring-green-100/50"
                      : "border-white/40 bg-white/10 text-white hover:bg-white hover:text-green-950",
                  )}
                  style={{
                    left: `${18 + (index % 4) * 18}%`,
                    top: `${34 + (index % 2) * 22}%`,
                  }}
                  aria-label={`Use ${plot.supplier} plot as reference`}
                >
                  {index + 1}
                </motion.button>
              ))}
          </AnimatePresence>
          <div className="absolute bottom-8 left-8 max-w-sm text-white">
            <p className="text-sm text-green-100/70">Geolocation layer</p>
            <h2 className="mt-3 text-5xl font-medium leading-none tracking-tighter">
              Plot risk and evidence map
            </h2>
          </div>
        </div>
      </div>
      <div className="grid gap-3 lg:col-span-5">
        {formOpen && (
          <form action={addPlot} className="grid gap-3 rounded-sm bg-white p-5">
            <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Supplier
              <select
                name="supplierId"
                required
                className="mt-2 w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium outline-none"
              >
                <option value="">Select supplier</option>
                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
              </select>
            </label>
            <Input name="crop" label="Crop" placeholder="Coffee" />
            <div className="grid gap-3 md:grid-cols-2">
              <Input name="latitude" label="Latitude" placeholder="12.9716" />
              <Input name="longitude" label="Longitude" placeholder="77.5946" />
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <Input name="hectares" label="Hectares" placeholder="4.8" />
              <Input name="deforestationRisk" label="Risk" placeholder="Unassessed" />
            </div>
            <button className="rounded-full bg-green-900 px-5 py-3 text-xs font-black uppercase tracking-wider text-white">
              Save Plot
            </button>
            {error && <p className="text-sm font-medium text-red-700">{error}</p>}
          </form>
        )}
        {plots.map((plot) => (
          <button
            key={plot.id}
            type="button"
            onClick={() => setSelected(plot.id)}
            className={cn(
              "rounded-sm p-5 text-left transition-all",
              selected === plot.id ? "bg-green-900 text-white" : "bg-white text-zinc-950",
            )}
          >
            <div className="flex justify-between gap-4">
              <span className="text-xs font-black uppercase tracking-wider opacity-50">
                {plot.crop}
              </span>
              <span className="text-xs font-bold">{plot.deforestationRisk} risk</span>
              <span className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${plot.gfwSource === "gfw_api" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}`}>{plot.gfwSource === "gfw_api" ? "Satellite (GFW)" : "Estimated"}</span>
            </div>
            <h3 className="mt-6 text-2xl font-medium tracking-tighter">
              {plot.supplier}
            </h3>
            <p className="mt-3 text-sm font-medium opacity-70">
              {plot.hectares} ha · {plot.latitude}, {plot.longitude} · {plot.evidence}
            </p>
          </button>
        ))}
        {!plots.length && (
          <EmptyState title="No plots mapped" body="Add a supplier plot with real coordinates to begin geolocation review." />
        )}
      </div>
    </div>
  );
}

export function EvidenceWorkspace({ initialDocuments }: { initialDocuments: EvidenceRecord[] }) {
  const [documents, setDocuments] = useState(initialDocuments);
  // Sync with refreshed server data (realtime updates via router.refresh()).
  useEffect(() => {
    setDocuments(initialDocuments);
  }, [initialDocuments]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ExtractionResult | null>(null);

  async function extract() {
    setLoading(true);
    setError("");
    const response = await fetch("/api/ai/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    const data = await response.json();
    setLoading(false);

    if (!response.ok) {
      setError(apiErrorMessage(data, "Extraction failed."));
      return;
    }

    setResult(data);
    setDocuments((current) => [
      {
        id: data.documentId || crypto.randomUUID(),
        title: `${data.documentType} · ${data.supplier}`,
        type: data.documentType,
        supplier: data.supplier,
        status: data.missingEvidence?.length ? "Needs review" : "Extracted",
        confidence: data.confidence,
        missing: data.missingEvidence || [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      ...current,
    ]);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="rounded-sm bg-white p-6 lg:col-span-5">
        <p className="text-sm text-zinc-400">AI extraction</p>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Paste supplier evidence, plot register text, legality documents, activity logs, or shipment notes..."
          className="mt-6 min-h-[300px] w-full resize-none rounded-sm border border-zinc-100 bg-zinc-50 p-5 text-sm font-medium leading-relaxed outline-none transition focus:border-green-900"
        />
        <button
          type="button"
          onClick={extract}
          disabled={loading || text.trim().length < 12}
          className="mt-5 center-item gap-2 rounded-full bg-green-900 px-6 py-3 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-1 disabled:opacity-40"
        >
          <Sparkles className="size-4" />
          {loading ? "Extracting" : "Extract Evidence"}
        </button>
        {error && <p className="mt-4 text-sm font-medium text-red-700">{error}</p>}
      </div>
      <div className="cinematic-visual-panel rounded-sm bg-green-950 p-6 text-white lg:col-span-7">
        {result ? (
          <div>
            <p className="text-sm text-green-100/60">Extraction result</p>
            <h2 className="mt-5 text-5xl font-medium leading-none tracking-tighter">
              {result.documentType}
            </h2>
            <p className="mt-5 max-w-2xl text-sm font-medium leading-relaxed text-green-50/70">
              {result.summary}
            </p>
            <div className="mt-8 grid gap-3 md:grid-cols-3">
              {result.evidenceFields.map((field) => (
                <div key={field.label} className="rounded-sm bg-white/10 p-4">
                  <p className="text-xs uppercase tracking-wider text-green-100/50">
                    {field.label}
                  </p>
                  <p className="mt-4 text-lg font-medium">{field.value}</p>
                  <p className="mt-2 text-xs text-green-200">{field.status}</p>
                </div>
              ))}
            </div>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              <Callout title="Missing evidence" items={result.missingEvidence} />
              <Callout title="Risk alerts" items={result.riskAlerts} />
            </div>
          </div>
        ) : (
          <div className="flex min-h-[430px] flex-col justify-end">
            <FileSearch className="size-12 text-green-200/50" />
            <h2 className="mt-8 text-6xl font-medium leading-none tracking-tighter">
              Upload, parse, validate.
            </h2>
            <p className="mt-5 max-w-md text-sm font-medium leading-relaxed text-green-50/70">
              Terravyr reads your supplier evidence with AI, saves the record,
              and prepares reviewer-ready audit inputs. Structured extraction — reviewer must mark VALIDATED; confidence is not legal certainty.
            </p>
          </div>
        )}
      </div>
      <div className="lg:col-span-12">
        <DocumentTable documents={documents} />
      </div>
    </div>
  );
}

export function ReportBuilder({
  suppliers,
  plots,
  documents,
}: {
  suppliers: SupplierRecord[];
  plots: PlotRecord[];
  documents: EvidenceRecord[];
}) {
  const [downloading, setDownloading] = useState<string | null>(null);
  const [error, setError] = useState("");
  const readiness = Math.round(
    suppliers.reduce((sum, supplier) => sum + supplier.evidence, 0) / Math.max(suppliers.length, 1),
  );

  async function downloadExport(href: string, filename: string) {
    setDownloading(href);
    setError("");
    try {
      const response = await fetch(href);
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(apiErrorMessage(data, "Export failed. Check your plan limits."));
        return;
      }
      const blob = await response.blob();
      const cd = response.headers.get("content-disposition") ?? "";
      const match = cd.match(/filename="([^"]+)"/);
      const finalFilename = match?.[1] ?? filename;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = finalFilename;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Download failed. Please try again.");
    } finally {
      setDownloading(null);
    }
  }

  const REPORT_OPTIONS = [
    {
      href: "/api/exports/audit-pack",
      filename: "terravyr-audit-pack.pdf",
      label: "Full Audit Pack",
      body: "Compliance export with executive summary, supplier register, plot register, and evidence index",
      format: "PDF",
      featured: true,
    },
    {
      href: "/api/exports/suppliers/pdf",
      filename: "terravyr-supplier-summary.pdf",
      label: "Supplier Summary",
      body: `${suppliers.length} supplier${suppliers.length !== 1 ? "s" : ""} with readiness and risk analysis`,
      format: "PDF",
      featured: false,
    },
    {
      href: "/api/exports/compliance",
      filename: "terravyr-compliance-report.pdf",
      label: "Compliance Report",
      body: "EUDR readiness assessment with compliance score and recommended actions",
      format: "PDF",
      featured: false,
    },
    {
      href: "/api/exports/workspace",
      filename: "terravyr-workspace-data.xlsx",
      label: "Full Data Export",
      body: "Multi-sheet spreadsheet: suppliers, plots, evidence, and activity history",
      format: "XLSX",
      featured: false,
    },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="cinematic-visual-panel rounded-sm bg-green-950 p-8 text-white lg:col-span-5">
        <p className="text-sm text-green-100/60">Evidence readiness</p>
        <div className="space-font mt-10 text-8xl tracking-tighter">{readiness}%</div>
        <p className="mt-6 text-sm font-medium leading-relaxed text-green-50/70">
          Average evidence completeness across {suppliers.length} supplier{suppliers.length !== 1 ? "s" : ""}, {plots.length} plot{plots.length !== 1 ? "s" : ""}, and {documents.length} evidence record{documents.length !== 1 ? "s" : ""}.
        </p>
        <div className="mt-8 grid gap-3">
          <button
            type="button"
            onClick={() => downloadExport("/api/exports/audit-pack", "terravyr-audit-pack.pdf")}
            disabled={!!downloading}
            className="center-item gap-2 rounded-full bg-white px-6 py-3 text-xs font-black uppercase tracking-wider text-zinc-950 transition-all hover:-translate-y-0.5 disabled:opacity-50"
          >
            <Download className="size-4" />
            {downloading === "/api/exports/audit-pack" ? "Preparing PDF..." : "Download Audit Pack (PDF)"}
          </button>
          <button
            type="button"
            onClick={() => downloadExport("/api/exports/workspace", "terravyr-workspace.xlsx")}
            disabled={!!downloading}
            className="center-item gap-2 rounded-full bg-white/10 px-6 py-3 text-xs font-black uppercase tracking-wider text-white/80 transition-all hover:bg-white/20 disabled:opacity-50"
          >
            <Download className="size-4" />
            {downloading === "/api/exports/workspace" ? "Preparing..." : "Full Data Export (XLSX)"}
          </button>
        </div>
        {error && <p className="mt-4 text-sm font-medium text-red-200">{error}</p>}
      </div>
      <div className="grid gap-4 lg:col-span-7">
        {REPORT_OPTIONS.map(({ href, filename, label, body, format }) => (
          <button
            key={href}
            type="button"
            onClick={() => downloadExport(href, filename)}
            disabled={!!downloading}
            className="group rounded-sm bg-white p-6 text-left transition-all hover:-translate-y-0.5 hover:shadow-sm disabled:opacity-60"
          >
            <div className="flex items-start justify-between gap-4">
              <h3 className="text-xl font-medium tracking-tighter group-hover:text-green-900">{label}</h3>
              <span className="shrink-0 rounded bg-zinc-100 px-2 py-1 text-xs font-bold tracking-wider text-zinc-500">
                {format}
              </span>
            </div>
            <p className="mt-3 text-sm font-medium text-zinc-500">{body}</p>
            <p className="mt-4 flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-zinc-300 group-hover:text-green-900">
              <Download className="size-3" />
              {downloading === href ? "Preparing..." : `Download ${format}`}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}

function Toolbar({
  query,
  setQuery,
  riskFilter,
  setRiskFilter,
  action,
}: {
  query: string;
  setQuery: (value: string) => void;
  riskFilter: string;
  setRiskFilter: (value: string) => void;
  action: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-sm bg-white p-4">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <label className="flex flex-1 items-center gap-3 rounded-full bg-zinc-50 px-5 py-3 text-sm text-zinc-500">
          <Search className="size-4" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search supplier, country, commodity..."
            className="w-full bg-transparent outline-none"
          />
        </label>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="center-item gap-2 rounded-full border border-zinc-200 px-5 py-3 text-xs font-black uppercase tracking-wider text-zinc-500"
          >
            <Filter className="size-4" />
            Filter
          </button>
          {action}
        </div>
      </div>
      {open && (
        <div className="mt-4 flex flex-wrap gap-3 border-t border-zinc-100 pt-4">
          {["All", "Unassessed", "Low", "Medium", "High", "Critical"].map((risk) => (
            <button
              key={risk}
              type="button"
              onClick={() => setRiskFilter(risk)}
              className={cn(
                "rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wider",
                riskFilter === risk ? "bg-green-900 text-white" : "bg-zinc-50 text-zinc-500",
              )}
            >
              {risk} risk
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Input({
  label,
  name,
  placeholder,
}: {
  label: string;
  name: string;
  placeholder: string;
}) {
  return (
    <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
      {label}
      <input
        name={name}
        placeholder={placeholder}
        className="mt-2 w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-950 outline-none"
      />
    </label>
  );
}

function Progress({ value }: { value: number }) {
  return (
    <div>
      <div className="h-1.5 rounded-full bg-zinc-100">
        <div className="h-full rounded-full bg-green-500" style={{ width: `${value}%` }} />
      </div>
      <p className="mt-2 text-xs font-medium opacity-60">{value}% evidence</p>
    </div>
  );
}

function Callout({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-sm bg-white/10 p-4">
      <p className="text-xs uppercase tracking-wider text-green-100/50">{title}</p>
      <div className="mt-4 grid gap-2">
        {(items.length ? items : ["None detected"]).map((item) => (
          <p key={item} className="text-sm text-green-50/80">
            {item}
          </p>
        ))}
      </div>
    </div>
  );
}

function DocumentTable({ documents }: { documents: EvidenceRecord[] }) {
  return (
    <div className="rounded-sm bg-white p-6">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <p className="text-sm text-zinc-400">Evidence vault</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight">Document register</h2>
        </div>
      </div>
      <div className="grid gap-3">
        {documents.map((document) => (
          <div
            key={document.id}
            className="grid gap-3 border-t border-zinc-100 py-4 text-sm font-medium md:grid-cols-12"
          >
            <div className="md:col-span-4">
              <span className="text-zinc-300">#{document.id.slice(0, 8).toUpperCase()}</span>
              <p className="mt-1 text-zinc-950">{document.title}</p>
            </div>
            <div className="text-zinc-500 md:col-span-3">{document.supplier}</div>
            <div className="text-zinc-500 md:col-span-2">{humanizeDocType(document.type)}</div>
            <div className="md:col-span-2">{document.status}</div>
            <div className="text-right text-green-800 md:col-span-1">
              {document.confidence}% <span className="text-[10px] font-normal text-zinc-400">(structured — not validated)</span>
            </div>
          </div>
        ))}
        {!documents.length && (
          <EmptyState title="No evidence yet" body="Upload or extract real supplier records to populate the evidence vault." />
        )}
      </div>
    </div>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-sm bg-white p-6">
      <p className="text-2xl font-medium tracking-tighter">{title}</p>
      <p className="mt-3 text-sm font-medium leading-relaxed text-zinc-500">{body}</p>
    </div>
  );
}
