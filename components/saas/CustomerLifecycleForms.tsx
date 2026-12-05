"use client";

import { FormEvent, useState } from "react";
import { CalendarDays, CheckCircle2, LifeBuoy, Loader2, Send } from "lucide-react";

type FieldOption = {
  label: string;
  value: string;
};

type FieldConfig = {
  name: string;
  label: string;
  placeholder?: string;
  type?: string;
  required?: boolean;
  autoComplete?: string;
  options?: FieldOption[];
  rows?: number;
};

type LifecycleFormProps = {
  endpoint: string;
  title: string;
  copy: string;
  submitLabel: string;
  successMessage: string;
  icon: "lead" | "demo" | "support";
  fields: FieldConfig[];
  hiddenValues: Record<string, string>;
};

const iconMap = {
  lead: Send,
  demo: CalendarDays,
  support: LifeBuoy,
};

function LifecycleForm({
  endpoint,
  title,
  copy,
  submitLabel,
  successMessage,
  icon,
  fields,
  hiddenValues,
}: LifecycleFormProps) {
  const Icon = iconMap[icon];
  const [state, setState] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setState("loading");
    setMessage("");

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(formData.entries())),
    });
    const data = await response.json();

    if (!response.ok) {
      setState("error");
      setMessage(data.error || "Submission failed. Please try again.");
      return;
    }

    form.reset();
    setState("success");
    setMessage(successMessage);
  }

  return (
    <form onSubmit={submitForm} className="rounded-sm bg-white p-6 lg:p-8">
      <div className="flex items-start justify-between gap-5">
        <div>
          <p className="text-sm text-zinc-400">{title}</p>
          <p className="mt-4 max-w-xl text-sm font-medium leading-relaxed text-zinc-500">{copy}</p>
        </div>
        <span className="center-item size-12 shrink-0 rounded-full bg-green-950 text-white">
          <Icon className="size-5" />
        </span>
      </div>

      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {fields.map((field) => (
          <FormField key={field.name} field={field} />
        ))}
      </div>

      {Object.entries(hiddenValues).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
      />

      <button
        type="submit"
        disabled={state === "loading"}
        className="mt-8 center-item gap-2 rounded-full bg-green-900 px-6 py-4 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-1 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {state === "loading" ? <Loader2 className="size-4 animate-spin" /> : <Icon className="size-4" />}
        {submitLabel}
      </button>

      {message && (
        <p
          className={`mt-5 flex items-start gap-2 rounded-sm p-4 text-sm font-medium ${
            state === "error" ? "bg-red-50 text-red-700" : "bg-green-50 text-green-800"
          }`}
        >
          {state !== "error" && <CheckCircle2 className="mt-0.5 size-4 shrink-0" />}
          {message}
        </p>
      )}
    </form>
  );
}

function FormField({ field }: { field: FieldConfig }) {
  const controlClass =
    "mt-2 w-full rounded-sm border border-zinc-100 bg-zinc-50 px-5 py-4 text-sm font-medium text-zinc-950 outline-none transition focus:border-green-900";
  const labelClass = field.rows ? "md:col-span-2" : "";

  return (
    <label className={`text-xs font-black uppercase tracking-[0.18em] text-zinc-400 ${labelClass}`}>
      {field.label}
      {field.options ? (
        <select
          name={field.name}
          required={field.required}
          defaultValue=""
          className={`${controlClass} appearance-none`}
        >
          <option value="" disabled>
            {field.placeholder || "Select one"}
          </option>
          {field.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : field.rows ? (
        <textarea
          name={field.name}
          required={field.required}
          placeholder={field.placeholder}
          rows={field.rows}
          className={`${controlClass} resize-none leading-relaxed`}
        />
      ) : (
        <input
          name={field.name}
          type={field.type || "text"}
          required={field.required}
          placeholder={field.placeholder}
          autoComplete={field.autoComplete}
          className={controlClass}
        />
      )}
    </label>
  );
}

export function LeadCaptureForm() {
  return (
    <LifecycleForm
      endpoint="/api/leads"
      title="Lead intake"
      copy="Share the corridor, commodity, and buying motion you want to de-risk."
      submitLabel="Send enquiry"
      successMessage="Thanks. The Terravyr team has your details and will follow up with the next best step."
      icon="lead"
      hiddenValues={{ source: "contact_page", page: "/contact", intent: "lead_capture" }}
      fields={[
        { name: "name", label: "Name", placeholder: "Asha Raman", required: true, autoComplete: "name" },
        { name: "email", label: "Work email", placeholder: "asha@company.com", type: "email", required: true, autoComplete: "email" },
        { name: "company", label: "Company", placeholder: "Your export company", required: true, autoComplete: "organization" },
        { name: "role", label: "Role", placeholder: "Sustainability lead", autoComplete: "organization-title" },
        { name: "commodity", label: "Commodity", placeholder: "Coffee, cocoa, soy..." },
        { name: "region", label: "Region", placeholder: "India, EU, LATAM..." },
        {
          name: "teamSize",
          label: "Team size",
          placeholder: "Select size",
          options: [
            { label: "1-10", value: "1-10" },
            { label: "11-50", value: "11-50" },
            { label: "51-250", value: "51-250" },
            { label: "251+", value: "251+" },
          ],
        },
        { name: "notes", label: "What should we know?", placeholder: "Supplier count, audit timing, buyer requirements...", rows: 5 },
      ]}
    />
  );
}

export function DemoSchedulerForm() {
  return (
    <LifecycleForm
      endpoint="/api/demos"
      title="Demo scheduling"
      copy="Book a focused walkthrough around supplier onboarding, evidence extraction, audit packs, or API workflows."
      submitLabel="Request demo"
      successMessage="Demo request received. The team will confirm a time against your preferred date."
      icon="demo"
      hiddenValues={{ source: "public_site", page: "/contact" }}
      fields={[
        { name: "name", label: "Name", placeholder: "Asha Raman", required: true, autoComplete: "name" },
        { name: "email", label: "Work email", placeholder: "asha@company.com", type: "email", required: true, autoComplete: "email" },
        { name: "company", label: "Company", placeholder: "Your export company", required: true, autoComplete: "organization" },
        { name: "role", label: "Role", placeholder: "Procurement director", autoComplete: "organization-title" },
        { name: "preferredDate", label: "Preferred date", type: "date" },
        { name: "timezone", label: "Timezone", placeholder: "IST, CET, EST..." },
        {
          name: "objective",
          label: "Demo objective",
          placeholder: "What workflow should the demo cover?",
          required: true,
          rows: 5,
        },
      ]}
    />
  );
}

export function SupportRequestForm() {
  return (
    <LifecycleForm
      endpoint="/api/support"
      title="Support request"
      copy="Send a support, sales, security, billing, or partnership request into the lifecycle queue."
      submitLabel="Create request"
      successMessage="Support request created. We have enough detail to route it to the right owner."
      icon="support"
      hiddenValues={{ source: "help_page", page: "/help" }}
      fields={[
        { name: "name", label: "Name", placeholder: "Asha Raman", required: true, autoComplete: "name" },
        { name: "email", label: "Work email", placeholder: "asha@company.com", type: "email", required: true, autoComplete: "email" },
        { name: "company", label: "Company", placeholder: "Your company", autoComplete: "organization" },
        { name: "role", label: "Role", placeholder: "Operations lead", autoComplete: "organization-title" },
        {
          name: "category",
          label: "Category",
          required: true,
          placeholder: "Select category",
          options: [
            { label: "Sales", value: "sales" },
            { label: "Billing", value: "billing" },
            { label: "Technical", value: "technical" },
            { label: "Security", value: "security" },
            { label: "Partnership", value: "partnership" },
            { label: "General", value: "general" },
          ],
        },
        {
          name: "severity",
          label: "Severity",
          required: true,
          placeholder: "Select severity",
          options: [
            { label: "Standard", value: "standard" },
            { label: "High", value: "high" },
            { label: "Urgent", value: "urgent" },
          ],
        },
        { name: "subject", label: "Subject", placeholder: "Short summary", required: true },
        { name: "message", label: "Message", placeholder: "Add the detail needed to route this request.", required: true, rows: 6 },
      ]}
    />
  );
}
