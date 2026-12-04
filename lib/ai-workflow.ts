/**
 * AI Workflow Assistant
 *
 * Generates role-specific task lists and executive compliance narratives
 * to drive weekly action on the dashboard.
 */

import type { WorkspaceData } from "@/lib/workspace-data";
import { chatWithFailover } from "@/lib/ai-chat";

export type WorkflowTask = {
  id: string;
  priority: "urgent" | "high" | "normal" | "low";
  title: string;
  description: string;
  href?: string;
  effort: "5min" | "30min" | "1hr" | "half-day";
  category: "evidence" | "supplier" | "report" | "workflow" | "risk" | "settings";
};

export type WeeklyBriefing = {
  tasks: WorkflowTask[];
  complianceStory: string;
  headline: string;
};

export type ExecutiveNarrative = {
  headline: string;
  body: string;
  callToAction: string;
};

const ROLE_TASK_FOCUS: Record<string, string> = {
  admin: "evidence gaps, supplier onboarding, approval workflows, compliance reports",
  manager: "supplier status reviews, evidence verification, deadline tracking",
  analyst: "risk scores, GFW alerts, deforestation data, compliance forecasts",
  auditor: "evidence quality, document validation, audit trails, DDS preparation",
};

/**
 * Generate a weekly task list tailored to the user's role and workspace state.
 */
export async function generateWeeklyTasks(
  data: WorkspaceData,
  userRole: string
): Promise<WorkflowTask[]> {
  const roleFocus = ROLE_TASK_FOCUS[userRole] ?? ROLE_TASK_FOCUS.admin;

  // Build data-driven tasks first (no AI needed for these)
  const tasks: WorkflowTask[] = [];
  let idx = 0;

  // High-priority: suppliers with <50% evidence
  const criticalSuppliers = data.suppliers.filter(s => s.evidence < 50);
  if (criticalSuppliers.length > 0) {
    tasks.push({
      id: `task-${idx++}`,
      priority: "urgent",
      title: `Upload evidence for ${criticalSuppliers.length} supplier${criticalSuppliers.length > 1 ? "s" : ""}`,
      description: `${criticalSuppliers[0].name}${criticalSuppliers.length > 1 ? ` and ${criticalSuppliers.length - 1} more have` : " has"} below 50% evidence coverage.`,
      href: `/evidence?filter=low-coverage`,
      effort: "1hr",
      category: "evidence",
    });
  }

  // High-priority: expiring documents
  const today = new Date();
  const thirtyDays = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
  const expiringDocs = data.documents.filter(d => {
    const docData = d as { expiresAt?: string | Date };
    if (!docData.expiresAt) return false;
    const exp = new Date(docData.expiresAt);
    return exp < thirtyDays && exp > today;
  });

  if (expiringDocs.length > 0) {
    tasks.push({
      id: `task-${idx++}`,
      priority: "high",
      title: `Renew ${expiringDocs.length} expiring document${expiringDocs.length > 1 ? "s" : ""}`,
      description: `${expiringDocs.length} evidence document${expiringDocs.length > 1 ? "s expire" : " expires"} within 30 days.`,
      href: `/evidence?filter=expiring`,
      effort: "30min",
      category: "evidence",
    });
  }

  // High-priority: no plots
  if (data.plots.length === 0) {
    tasks.push({
      id: `task-${idx++}`,
      priority: "urgent",
      title: "Import production plot coordinates",
      description: "EUDR requires GPS coordinates for all production plots. Import via GeoJSON or enter manually.",
      href: "/plots",
      effort: "30min",
      category: "supplier",
    });
  }

  // Medium: generate audit pack if >70% ready
  if (data.metrics.workspaceReadiness >= 70 && data.reports.length === 0) {
    tasks.push({
      id: `task-${idx++}`,
      priority: "high",
      title: "Generate your first EUDR audit pack",
      description: `Workspace is ${data.metrics.workspaceReadiness}% ready. Generate an audit pack to review.`,
      href: "/reports",
      effort: "5min",
      category: "report",
    });
  }

  // Add AI-generated tasks if under limit
  if (tasks.length < 5 && data.suppliers.length > 0) {
    try {
      const prompt = `You are a compliance expert. Suggest 2 specific actions for a ${userRole} in a company managing EUDR compliance.

Context:
- Suppliers: ${data.suppliers.length} total, ${criticalSuppliers.length} with critical evidence gaps
- Evidence readiness: ${data.metrics.workspaceReadiness}%
- Plots imported: ${data.plots.length}
- Role focus areas: ${roleFocus}

Return ONLY a JSON array of up to 2 task objects: 
[{"title": "...", "description": "...", "priority": "normal"|"high", "effort": "5min"|"30min"|"1hr", "category": "evidence"|"supplier"|"report"|"workflow"|"risk"|"settings"}]`;

      const { content: raw } = await chatWithFailover("risk", [{ role: "user", content: prompt }], { json: true });
      if (raw) {
        const parsed = JSON.parse(raw) as { tasks?: WorkflowTask[] } | WorkflowTask[];
        const aiTasks = Array.isArray(parsed) ? parsed : (parsed.tasks ?? []);
        for (const t of aiTasks.slice(0, 2)) {
          tasks.push({
            id: `task-${idx++}`,
            priority: t.priority ?? "normal",
            title: t.title ?? "Review compliance status",
            description: t.description ?? "",
            effort: t.effort ?? "30min",
            category: t.category ?? "evidence",
          });
        }
      }
    } catch {
      // AI tasks are additive; continue without them
    }
  }

  return tasks.slice(0, 6);
}

/**
 * Generate an AI-written weekly compliance story for the dashboard.
 */
export async function generateExecutiveNarrative(
  data: WorkspaceData
): Promise<ExecutiveNarrative> {
  const readiness = data.metrics.workspaceReadiness;
  const eudrDeadline = new Date("2026-12-30");
  const daysLeft = Math.max(0, Math.ceil((eudrDeadline.getTime() - Date.now()) / (1000 * 60 * 60 * 24)));

  try {
    const { content: raw } = await chatWithFailover(
      "briefing",
      [
        {
          role: "user",
          content: `Write a concise 2-sentence compliance story for an executive dashboard. 
            
Facts: ${data.suppliers.length} suppliers, ${readiness}% evidence readiness, ${daysLeft} days to EUDR deadline, ${data.plots.length} plots mapped.

Return JSON: {"headline": "one sentence (max 12 words)", "body": "two sentences", "callToAction": "3-5 word action phrase"}`,
        },
      ],
      { json: true },
    );
    if (raw) {
      const parsed = JSON.parse(raw) as ExecutiveNarrative;
      return {
        headline: parsed.headline ?? `${readiness}% compliant — ${daysLeft} days to deadline`,
        body: parsed.body ?? "",
        callToAction: parsed.callToAction ?? "View full report",
      };
    }
  } catch {
    // Fall through to default
  }

  // Fallback
  const tone = readiness >= 90 ? "strong" : readiness >= 70 ? "progressing" : "needs attention";
  return {
    headline: `Compliance ${tone} — ${daysLeft} days to EUDR`,
    body: `Your workspace has ${data.suppliers.length} suppliers at ${readiness}% evidence readiness. ${
      readiness >= 80
        ? "You are on track to meet the December 2026 EUDR deadline."
        : "Prioritise evidence uploads to close the gap before the deadline."
    }`,
    callToAction: readiness >= 80 ? "View full report" : "Upload evidence",
  };
}
