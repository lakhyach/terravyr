"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Download, FileSearch, MapPin, Send, ShieldCheck, Sparkles, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { humanizeAction, humanizeStatus, humanizeDocType, formatDate } from "@/lib/labels";
import type { ActivityRecord, EvidenceRecord, PlotRecord, SupplierRecord } from "@/lib/workspace-data";

type SupplierDetail = SupplierRecord & { region?: string | null; notes?: string | null };

type PortalRequestRecord = {
  id: string;
  supplierName: string;
  supplierEmail: string;
  status: string;
  expiresAt: string;
  respondedAt: string | null;
  createdAt: string;
};

const tabs = [
  { id: "overview", label: "Overview" },
  { id: "plots", label: "Plots" },
  { id: "evidence", label: "Evidence" },
  { id: "portal", label: "Portal" },
  { id: "activity", label: "Activity" },
  { id: "exports", label: "Exports" },
] as const;

export function SupplierWorkspace({
  supplier: initialSupplier,
  plots,
  documents,
  portalRequests,
  activity,
}: {
  supplier: SupplierDetail;
  plots: PlotRecord[];
  documents: EvidenceRecord[];
  portalRequests: PortalRequestRecord[];
  activity: ActivityRecord[];
}) {
  const [supplier, setSupplier] = useState(initialSupplier);
  const [activeTab, setActiveTab] = useState<typeof tabs[number]["id"]>("overview");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [inviteStatus, setInviteStatus] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [inviteSending, setInviteSending] = useState(false);

  const plotCount = plots.length;

  const summary = useMemo(
    () => [
      { label: "Risk status", value: supplier.risk || "Unassessed", icon: ShieldCheck },
      { label: "Supplier status", value: humanizeStatus(supplier.status), icon: Users },
      { label: "Evidence completion", value: `${supplier.evidence}%`, icon: Sparkles },
      { label: "Plot count", value: `${plotCount} plots`, icon: MapPin },
    ],
    [supplier.risk, supplier.status, supplier.evidence, plotCount],
  );

  async function updateSupplier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    const formData = new FormData(event.currentTarget);
    const payload = {
      name: String(formData.get("name") || supplier.name).trim(),
      country: String(formData.get("country") || supplier.country).trim(),
      commodity: String(formData.get("commodity") || supplier.commodity).trim(),
      region: String(formData.get("region") || "").trim() || null,
      risk: String(formData.get("risk") || supplier.risk).trim(),
      notes: String(formData.get("notes") || "").trim() || null,
    };

    setSaving(true);
    try {
      const response = await fetch(`/api/suppliers/${supplier.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data?.error || "Unable to update supplier.");
        return;
      }
      setSupplier((current) => ({
        ...current,
        ...data.supplier,
      }));
      setSuccess("Supplier record updated.");
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Unable to update supplier.");
    } finally {
      setSaving(false);
    }
  }

  async function sendPortalInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setInviteError("");
    setInviteStatus("");
    const formData = new FormData(event.currentTarget);
    const supplierEmail = String(formData.get("supplierEmail") || "").trim();
    const recipientName = String(formData.get("recipientName") || "").trim() || undefined;

    if (!supplierEmail) {
      setInviteError("Supplier email is required.");
      return;
    }

    setInviteSending(true);
    try {
      const response = await fetch("/api/supplier-portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId: supplier.id,
          supplierName: supplier.name,
          supplierEmail,
          recipientName,
          expiresInDays: 14,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setInviteError(data?.error || "Unable to send supplier invite.");
        return;
      }
      setInviteStatus(`Invite created. Portal URL copied.`);
      setTimeout(() => setInviteStatus(""), 5000);
      navigator.clipboard.writeText(data.portal?.url || "");
    } catch (inviteErrorValue) {
      setInviteError(inviteErrorValue instanceof Error ? inviteErrorValue.message : "Unable to send supplier invite.");
    } finally {
      setInviteSending(false);
    }
  }

  return (
    <div className="grid gap-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-sm border border-zinc-200 bg-white p-6">
          <p className="text-sm uppercase tracking-[0.2em] text-zinc-400">Supplier details</p>
          <h2 className="mt-4 text-4xl font-medium tracking-tighter text-zinc-950">{supplier.name}</h2>
          <p className="mt-4 text-sm leading-relaxed text-zinc-600">
            {supplier.country}
            {supplier.region ? ` · ${supplier.region}` : ""}
            <br />
            {supplier.commodity}
          </p>
          <div className="mt-6 grid gap-3 text-sm text-zinc-700">
            <div>
              <span className="font-semibold">Status:</span> {humanizeStatus(supplier.status)}
            </div>
            <div>
              <span className="font-semibold">Risk:</span> {supplier.risk}
            </div>
            <div>
              <span className="font-semibold">Evidence:</span> {supplier.evidence}%
            </div>
            <div>
              <span className="font-semibold">Created:</span> {formatDate(supplier.createdAt)}
            </div>
            <div>
              <span className="font-semibold">Last update:</span> {formatDate(supplier.lastUpdate)}
            </div>
          </div>
          {supplier.notes ? (
            <div className="mt-6 rounded-sm bg-zinc-50 p-4 text-sm text-zinc-700">
              <p className="font-semibold text-zinc-900">Notes</p>
              <p className="mt-2 leading-relaxed">{supplier.notes}</p>
            </div>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {summary.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="rounded-sm border border-zinc-200 bg-white p-5">
                <div className="flex items-center gap-3 text-zinc-500">
                  <Icon className="size-4" />
                  <span className="text-xs uppercase tracking-[0.2em]">{item.label}</span>
                </div>
                <p className="mt-4 text-2xl font-semibold text-zinc-950">{item.value}</p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-sm bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-zinc-400">Workspace tabs</p>
            <p className="mt-2 text-sm font-medium text-zinc-700">Manage supplier workflow, evidence, portal requests, and exports from one place.</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "rounded-full px-4 py-2 text-xs font-black uppercase tracking-wider transition-all",
                activeTab === tab.id
                  ? "bg-green-950 text-white"
                  : "border border-zinc-200 bg-white text-zinc-500 hover:border-zinc-300 hover:text-zinc-900",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-sm bg-white p-6">
        {activeTab === "overview" && (
          <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
            <div className="grid gap-6">
              <section>
                <h3 className="text-xl font-semibold tracking-tighter text-zinc-950">Overview</h3>
                <p className="mt-3 text-sm leading-relaxed text-zinc-600">
                  Review the supplier record, update identity or risk state, and preserve workspace alignment for audits.
                </p>
              </section>
              <div className="grid gap-4 sm:grid-cols-2">
                <DetailCard label="Country" value={supplier.country} />
                <DetailCard label="Region" value={supplier.region || "Not assigned"} />
                <DetailCard label="Commodity" value={supplier.commodity} />
                <DetailCard label="Status" value={humanizeStatus(supplier.status)} />
              </div>
            </div>

            <form onSubmit={updateSupplier} className="grid gap-4 rounded-sm border border-zinc-200 bg-zinc-50 p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <LabelInput label="Supplier name" name="name" defaultValue={supplier.name} />
                <LabelInput label="Country" name="country" defaultValue={supplier.country} />
                <LabelInput label="Commodity" name="commodity" defaultValue={supplier.commodity} />
                <LabelInput label="Region" name="region" defaultValue={supplier.region || ""} />
                <LabelInput label="Risk" name="risk" defaultValue={supplier.risk} />
              </div>
              <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
                Notes
                <textarea
                  name="notes"
                  defaultValue={supplier.notes || ""}
                  rows={5}
                  className="w-full rounded-sm border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-950 outline-none"
                />
              </label>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-green-950 px-5 py-3 text-xs font-black uppercase tracking-wider text-white transition-all disabled:opacity-50"
                >
                  {saving ? "Saving" : "Save changes"}
                </button>
                {success ? <p className="text-sm font-medium text-emerald-700">{success}</p> : null}
                {error ? <p className="text-sm font-medium text-red-700">{error}</p> : null}
              </div>
            </form>
          </div>
        )}

        {activeTab === "plots" && (
          <div className="grid gap-4">
            <h3 className="text-xl font-semibold tracking-tighter text-zinc-950">Plots</h3>
            {plots.length ? (
              <div className="grid gap-3">
                {plots.map((plot) => (
                  <div key={plot.id} className="rounded-sm border border-zinc-200 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <span className="text-xs uppercase tracking-[0.2em] text-zinc-400">{plot.crop}</span>
                      <span className="text-xs font-bold uppercase tracking-[0.16em] text-zinc-600">{plot.deforestationRisk}</span>
                    </div>
                    <h4 className="mt-3 text-2xl font-semibold text-zinc-950">{plot.supplier}</h4>
                    <p className="mt-2 text-sm text-zinc-600">
                      {plot.hectares} ha · {plot.latitude}, {plot.longitude}
                    </p>
                    <p className="mt-3 text-sm text-zinc-700">Evidence status: {plot.evidence}</p>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="No supplier plots" body="Add geolocated plots to connect evidence and risk to this supplier." />
            )}
          </div>
        )}

        {activeTab === "evidence" && (
          <div className="grid gap-4">
            <h3 className="text-xl font-semibold tracking-tighter text-zinc-950">Evidence</h3>
            {documents.length ? (
              <div className="grid gap-3">
                {documents.map((document) => (
                  <div key={document.id} className="rounded-sm border border-zinc-200 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <span className="text-xs uppercase tracking-[0.2em] text-zinc-400">{humanizeDocType(document.type)}</span>
                      <span className="text-xs font-bold uppercase tracking-[0.16em] text-zinc-600">{humanizeStatus(document.status)}</span>
                    </div>
                    <h4 className="mt-3 text-2xl font-semibold text-zinc-950">{document.title}</h4>
                    <div className="mt-2 grid gap-2 sm:grid-cols-3 text-sm text-zinc-600">
                      <span>Confidence {document.confidence}%</span>
                      <span>{document.supplier}</span>
                      <span>{document.updatedAt}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="No evidence found" body="Upload or assign documents to this supplier to populate the evidence vault." />
            )}
          </div>
        )}

        {activeTab === "portal" && (
          <div className="grid gap-4">
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-sm border border-zinc-200 p-5">
                <p className="text-sm uppercase tracking-[0.2em] text-zinc-400">Supplier portal</p>
                <p className="mt-3 text-sm leading-relaxed text-zinc-600">
                  Send a secure supplier portal invite and let the supplier upload evidence directly to the workspace.
                </p>
                <form onSubmit={sendPortalInvite} className="grid gap-4 mt-5">
                  <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Supplier email
                    <input
                      name="supplierEmail"
                      type="email"
                      required
                      className="w-full rounded-sm border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-950 outline-none"
                      placeholder="supplier@example.com"
                    />
                  </label>
                  <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Recipient name
                    <input
                      name="recipientName"
                      className="w-full rounded-sm border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-950 outline-none"
                      placeholder="Optional contact name"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={inviteSending}
                    className="rounded-full bg-green-950 px-5 py-3 text-xs font-black uppercase tracking-wider text-white transition-all disabled:opacity-50"
                  >
                    {inviteSending ? "Sending" : "Send portal invite"}
                  </button>
                  {inviteStatus ? <p className="text-sm font-medium text-emerald-700">{inviteStatus}</p> : null}
                  {inviteError ? <p className="text-sm font-medium text-red-700">{inviteError}</p> : null}
                </form>
              </div>
              <div className="rounded-sm border border-zinc-200 p-5">
                <p className="text-sm uppercase tracking-[0.2em] text-zinc-400">Recent requests</p>
                {portalRequests.length ? (
                  <div className="mt-5 grid gap-3">
                    {portalRequests.map((request) => (
                      <div key={request.id} className="rounded-sm bg-zinc-50 p-4">
                        <p className="text-sm font-semibold text-zinc-950">{request.supplierEmail}</p>
                        <p className="mt-2 text-sm text-zinc-600">{humanizeStatus(request.status)}</p>
                        <p className="mt-1 text-xs uppercase tracking-[0.18em] text-zinc-400">
                          Created {formatDate(request.createdAt)} · Expires {formatDate(request.expiresAt)}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-5 text-sm text-zinc-600">No portal invites have been created for this supplier yet.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === "activity" && (
          <div className="grid gap-4">
            <h3 className="text-xl font-semibold tracking-tighter text-zinc-950">Activity</h3>
            {activity.length ? (
              <div className="grid gap-3">
                {activity.map((event, index) => (
                  <div key={`${event.time}-${index}`} className="rounded-sm border border-zinc-200 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs uppercase tracking-[0.18em] text-zinc-400">
                      <span>{humanizeAction(event.action)}</span>
                      <span>{event.time.slice(0, 10)}</span>
                    </div>
                    <p className="mt-3 text-sm text-zinc-700">{event.actor} · {event.target}</p>
                    <p className="mt-2 text-xs text-zinc-500">{event.object}</p>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="No supplier activity" body="Activity will appear after supplier, plot, or evidence updates." />
            )}
          </div>
        )}

        {activeTab === "exports" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-sm border border-zinc-200 p-5">
              <div className="flex items-center gap-3 text-zinc-500">
                <Download className="size-4" />
                <span className="text-xs uppercase tracking-[0.2em]">Supplier exports</span>
              </div>
              <h3 className="mt-4 text-xl font-semibold text-zinc-950">Export workspace records</h3>
              <p className="mt-3 text-sm leading-relaxed text-zinc-600">
                Download supplier and workspace records as CSV or create a JSON audit pack for compliance review.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href="/api/exports/suppliers"
                  className="rounded-full border border-zinc-200 bg-white px-5 py-3 text-xs font-black uppercase tracking-wider text-zinc-950"
                >
                  Download suppliers CSV
                </a>
                <a
                  href="/api/exports/audit-pack"
                  className="rounded-full border border-zinc-200 bg-white px-5 py-3 text-xs font-black uppercase tracking-wider text-zinc-950"
                >
                  Download audit pack
                </a>
              </div>
            </div>
            <div className="rounded-sm border border-zinc-200 p-5">
              <p className="text-sm uppercase tracking-[0.2em] text-zinc-400">Export notes</p>
              <p className="mt-4 text-sm leading-relaxed text-zinc-600">
                The CSV export contains all supplier records in your workspace, including this supplier. Use the audit pack to preserve proof lineage for supplier, plot, document, and activity workflows.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function LabelInput({ label, name, defaultValue }: { label: string; name: string; defaultValue: string }) {
  return (
    <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
      {label}
      <input
        name={name}
        defaultValue={defaultValue}
        className="w-full rounded-sm border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-950 outline-none"
      />
    </label>
  );
}

function DetailCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-sm border border-zinc-200 bg-zinc-50 p-5">
      <p className="text-xs uppercase tracking-[0.2em] text-zinc-400">{label}</p>
      <p className="mt-3 text-xl font-semibold text-zinc-950">{value}</p>
    </div>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-sm border border-zinc-200 bg-zinc-50 p-10 text-center">
      <p className="text-2xl font-semibold tracking-tighter text-zinc-950">{title}</p>
      <p className="mt-3 text-sm leading-relaxed text-zinc-600">{body}</p>
    </div>
  );
}
