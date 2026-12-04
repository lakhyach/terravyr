import { cpSync, existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { config } from "dotenv";

const envFile = process.env.ENV_FILE || ".env.local";
if (!process.env.SKIP_ENV_FILE && existsSync(envFile)) {
  config({ path: envFile, override: false, quiet: true });
}

// Default to production for the standalone server. Without this, Next inlines
// `process.env.NODE_ENV` checks at build time and a non-production build tree-
// shakes runtime production guards (e.g. the /debug guard). An operator can
// still override with NODE_ENV=development for local debugging.
if (!process.env.NODE_ENV) process.env.NODE_ENV = "production";

// Next's standalone server binds to process.env.HOSTNAME. On Windows/MSYS that
// is the machine name (LAPTOP-...) and inside Docker it is the container id, so
// the server ends up unreachable on 127.0.0.1 — health checks, Playwright, and
// container probes all fail against loopback while the hostname works. Default
// to all interfaces unless an operator sets HOST explicitly.
process.env.HOSTNAME = process.env.HOST || process.env.HOSTNAME_OVERRIDE || "0.0.0.0";

const candidates = [
  join(process.cwd(), "server.js"),
  join(process.cwd(), ".next", "standalone", "server.js"),
];
const serverPath = candidates.find((candidate) => existsSync(candidate));

if (!serverPath) {
  throw new Error("Standalone server.js was not found. Run `npm run build` first.");
}

const standaloneRoot = join(process.cwd(), ".next", "standalone");
if (serverPath.includes(`${join(".next", "standalone")}`) || serverPath.includes(".next\\standalone")) {
  const publicSource = join(process.cwd(), "public");
  const publicTarget = join(standaloneRoot, "public");
  const staticSource = join(process.cwd(), ".next", "static");
  const staticTarget = join(standaloneRoot, ".next", "static");

  if (existsSync(publicSource)) {
    cpSync(publicSource, publicTarget, { recursive: true, force: true });
  }
  if (existsSync(staticSource)) {
    cpSync(staticSource, staticTarget, { recursive: true, force: true });
  }

  // PDFKit requires its AFM font metric files at a path relative to the
  // bundled chunk. Copy them from node_modules to where pdfkit resolves them.
  const pdfkitDataSource = join(process.cwd(), "node_modules", "pdfkit", "js", "data");
  const chunksDir = join(standaloneRoot, ".next", "server", "chunks");
  const pdfkitDataTarget = join(chunksDir, "data");
  if (existsSync(pdfkitDataSource) && existsSync(chunksDir)) {
    cpSync(pdfkitDataSource, pdfkitDataTarget, { recursive: true, force: true });
  }
}

await import(pathToFileURL(serverPath).href);
