import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const excludedDirs = new Set([
  ".git",
  ".next",
  "node_modules",
  "qa-artifacts",
  "test-results",
  "playwright-report",
  "coverage",
]);
const excludedFiles = [/^\.env($|\.)/, /package-lock\.json$/];
const patterns = [
  ["OpenAI API key", /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/],
  ["Groq API key", /\bgsk_[A-Za-z0-9_-]{20,}\b/],
  ["Stripe secret key", /\bsk_(?:test|live)_[A-Za-z0-9]{16,}\b/],
  ["Stripe webhook secret", /\bwhsec_[A-Za-z0-9_]{16,}\b/],
  ["Razorpay key id", /\brzp_(?:test|live)_[A-Za-z0-9]{10,}\b/],
  ["Razorpay plan id", /\bplan_[A-Za-z0-9]{10,}\b/],
  ["SendGrid API key", /\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\b/],
  ["AWS-style access key", /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ["Private key block", /-----BEGIN (?:RSA |EC |OPENSSH |)PRIVATE KEY-----/],
];

const findings = [];

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    const rel = relative(root, path).replaceAll("\\", "/");
    if (excludedDirs.has(entry)) continue;

    let stat;
    try {
      stat = statSync(path);
    } catch (error) {
      if (error?.code === "ENOENT") continue;
      throw error;
    }

    if (stat.isDirectory()) {
      walk(path);
      continue;
    }

    if (excludedFiles.some((regex) => regex.test(entry)) || stat.size > 1024 * 1024) continue;
    const content = readFileSync(path, "utf8");
    const lines = content.split(/\r?\n/);

    for (const [label, regex] of patterns) {
      for (let index = 0; index < lines.length; index += 1) {
        regex.lastIndex = 0;
        if (regex.test(lines[index])) {
          findings.push(`${rel}:${index + 1} ${label}`);
        }
      }
    }
  }
}

walk(root);

if (findings.length) {
  console.error("Potential committed secrets detected:");
  for (const finding of findings) console.error(`- ${finding}`);
  process.exit(1);
}

console.log("No committed secret patterns detected outside ignored local env/artifact paths.");
