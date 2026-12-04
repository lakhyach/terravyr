import type { NextRequest } from "next/server";
import { z } from "zod";

const requiredText = (label: string, max = 160) =>
  z.string({ error: `${label} is required.` }).trim().min(2, `${label} is required.`).max(max);

const optionalText = (max = 160) =>
  z.preprocess((value) => {
    if (typeof value !== "string") return undefined;
    const trimmed = value.trim();
    return trimmed.length ? trimmed : undefined;
  }, z.string().max(max).optional());

const emailField = z
  .string({ error: "A work email is required." })
  .trim()
  .email("Enter a valid work email.")
  .max(254)
  .transform((value) => value.toLowerCase());

const lifecycleFields = {
  name: requiredText("Name", 120),
  email: emailField,
  company: requiredText("Company", 160),
  role: optionalText(120),
  source: optionalText(120),
  page: optionalText(240),
  campaign: optionalText(160),
  website: optionalText(160),
};

export const leadCaptureSchema = z.object({
  ...lifecycleFields,
  teamSize: optionalText(80),
  commodity: optionalText(120),
  region: optionalText(120),
  intent: optionalText(120),
  notes: optionalText(1200),
});

export const demoRequestSchema = z.object({
  ...lifecycleFields,
  preferredDate: z.preprocess((value) => {
    if (typeof value !== "string") return undefined;
    const trimmed = value.trim();
    return trimmed.length ? trimmed : undefined;
  }, z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid preferred date.")
    .refine((value) => !Number.isNaN(new Date(`${value}T12:00:00.000Z`).valueOf()), "Use a valid preferred date.")
    .optional()),
  timezone: optionalText(80),
  objective: requiredText("Demo objective", 1200),
});

export const supportRequestSchema = z.object({
  ...lifecycleFields,
  company: optionalText(160),
  category: z.enum(["sales", "billing", "technical", "security", "partnership", "general"]),
  severity: z.enum(["standard", "high", "urgent"]),
  subject: requiredText("Subject", 180),
  message: requiredText("Message", 3000),
});

export function isHoneypotSubmission(input: { website?: string }) {
  return Boolean(input.website?.trim());
}

export function optionalDate(value?: string) {
  if (!value) return undefined;
  const date = new Date(`${value}T12:00:00.000Z`);
  return Number.isNaN(date.valueOf()) ? undefined : date;
}

export function publicRequestMetadata(
  request: NextRequest,
  payload: { page?: string; campaign?: string; source?: string },
) {
  const values = {
    page: payload.page,
    campaign: payload.campaign,
    source: payload.source,
    referrer: request.headers.get("referer")?.slice(0, 500),
    userAgent: request.headers.get("user-agent")?.slice(0, 500),
  };

  return Object.fromEntries(
    Object.entries(values).filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
}
