/**
 * lib/labels.ts — Shared human-readable label functions
 * =======================================================
 * Isomorphic (works in both client and server components).
 * No Node.js dependencies — safe to import anywhere.
 *
 * NOTE: lib/report-pdf.ts re-exports these for backwards compatibility.
 */

// ─── Human-readable event labels ──────────────────────────────────────────
export const ACTION_LABELS: Record<string, string> = {
  "auth.signin": "User Login",
  "auth.signup": "Account Created",
  "auth.signout": "User Logout",
  "auth.password_reset": "Password Reset",
  "auth.password_changed": "Password Changed",
  "supplier.create": "Supplier Added",
  "supplier.created": "Supplier Added",
  "supplier.update": "Supplier Updated",
  "supplier.updated": "Supplier Updated",
  "supplier.delete": "Supplier Removed",
  "supplier.deleted": "Supplier Removed",
  "evidence.upload": "Evidence Submitted",
  "evidence.uploaded": "Evidence Submitted",
  "evidence.extract": "AI Extraction Run",
  "evidence.extracted": "AI Extraction Completed",
  "evidence.delete": "Evidence Removed",
  "evidence.deleted": "Evidence Removed",
  "plot.create": "Plot Added",
  "plot.created": "Plot Added",
  "plot.update": "Plot Updated",
  "plot.updated": "Plot Updated",
  "plot.delete": "Plot Removed",
  "plot.deleted": "Plot Removed",
  "report.generate": "Report Generated",
  "report.generated": "Report Generated",
  "report.download": "Report Downloaded",
  "report.downloaded": "Report Downloaded",
  "report.exported": "Report Exported",
  "api_key.create": "API Key Created",
  "api_key.revoke": "API Key Revoked",
  "api_key.created": "API Key Created",
  "api_key.revoked": "API Key Revoked",
  "api_token.create": "API Key Created",
  "api_token.created": "API Key Created",
  "api_token.revoke": "API Key Revoked",
  "api_token.revoked": "API Key Revoked",
  "member.invite": "Member Invited",
  "member.remove": "Member Removed",
  "member.role_updated": "Member Role Updated",
  "billing.upgrade": "Plan Upgraded",
  "billing.downgrade": "Plan Downgraded",
  "billing.subscription_created": "Subscription Started",
  "billing.subscription_cancelled": "Subscription Cancelled",
  "workspace.created": "Workspace Created",
  "workspace.updated": "Workspace Updated",
  "onboarding.completed": "Onboarding Completed",
  "audit_pack.exported": "Audit Pack Exported",
  "ai.extraction.completed": "AI Extraction Completed",
  "ai.job.completed": "AI Job Completed",
  "invite.created": "Invitation Sent",
  "profile.updated": "Profile Updated",
  "supplier_portal.created": "Supplier Portal Created",
  "supplier_portal_request": "Supplier Portal Created",
  "supplier.portal_request": "Supplier Portal Created",
  "upload.signed": "Document Upload Initiated",
  "upload.completed": "Document Uploaded",
  "uploads.signed": "Document Upload Initiated",
  "webhook.created": "Webhook Created",
  "webhook.deleted": "Webhook Removed",
  "webhook.delivery_failed": "Webhook Delivery Failed",
  "sso.configured": "SSO Configured",
  "sso.disabled": "SSO Disabled",
};

export function humanizeAction(action: string): string {
  if (ACTION_LABELS[action]) return ACTION_LABELS[action];
  return action
    .replace(/_/g, " ")
    .split(".")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" — ");
}

export function humanizeRole(role: string): string {
  const map: Record<string, string> = {
    OWNER: "Owner", ADMIN: "Administrator", ANALYST: "Analyst", VIEWER: "Viewer",
  };
  return map[role.toUpperCase()] ?? role;
}

export function humanizeStatus(status: string): string {
  const map: Record<string, string> = {
    ACTIVE: "Active", INVITED: "Invited", REVIEW_NEEDED: "Review Required",
    EVIDENCE_READY: "Evidence Ready", EXTRACTED: "Extracted",
    NEEDS_REVIEW: "Needs Review", PENDING: "Pending",
    pending: "Pending", active: "Active", trialing: "Trial Active",
    past_due: "Payment Due", canceled: "Cancelled",
    Low: "Low Risk", Medium: "Medium Risk", High: "High Risk",
    Unassessed: "Not Assessed", Unknown: "Unknown",
    starter: "Starter Plan", growth: "Growth Plan", scale: "Scale Plan", trial: "Free Trial",
  };
  return map[status] ?? status;
}

export function humanizeRisk(risk: string): string {
  if (!risk || risk === "Unassessed") return "Not Assessed";
  return risk;
}

// Human-readable report type labels
const REPORT_TYPE_LABELS: Record<string, string> = {
  workspace_audit_pack: "Workspace Audit Pack",
  audit_pack: "Audit Pack",
  supplier_summary: "Supplier Summary",
  compliance_report: "Compliance Report",
  activity_report: "Activity Report",
  evidence_report: "Evidence Report",
  due_diligence: "Due Diligence Report",
  eudr_compliance: "EUDR Compliance Report",
};

export function humanizeReportType(type: string): string {
  if (REPORT_TYPE_LABELS[type]) return REPORT_TYPE_LABELS[type];
  return type
    .replace(/_/g, " ")
    .split(" ")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");
}

// Acronyms that should stay uppercase in humanized document-type labels.
const DOC_TYPE_ACRONYMS = new Set(["rspo", "eudr", "dds", "gps", "gfw", "csrd", "id", "kyc"]);

export function humanizeDocType(type: string): string {
  if (!type) return "Document";
  return type
    .replace(/[_-]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((word) =>
      DOC_TYPE_ACRONYMS.has(word.toLowerCase())
        ? word.toUpperCase()
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(" ");
}

export function humanizeReportStatus(status: string): string {
  const map: Record<string, string> = {
    generated: "Generated",
    pending: "Pending",
    processing: "Processing",
    failed: "Failed",
    ready: "Ready",
    expired: "Expired",
    draft: "Draft",
    GENERATED: "Generated",
    PENDING: "Pending",
    FAILED: "Failed",
    completed: "Completed",
  };
  return map[status] ?? (status.charAt(0).toUpperCase() + status.slice(1));
}

export function confidenceLabel(pct: number | null | undefined): string {
  if (pct == null) return "—";
  if (pct >= 90) return `${pct}% · High Confidence`;
  if (pct >= 70) return `${pct}% · Medium Confidence`;
  return `${pct}% · Low Confidence`;
}

export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" });
}

export function formatDateTime(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleString("en-GB", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
    timeZone: "UTC",
  });
}
