import { spawn } from "node:child_process";
import { readdir, rm } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const standaloneDirectory = join(root, ".next", "standalone");

function runBuild() {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [join(root, "node_modules", "next", "dist", "bin", "next"), "build", "--webpack"],
      { cwd: root, env: process.env, stdio: "inherit", windowsHide: true },
    );

    child.once("error", reject);
    child.once("exit", (code, signal) => {
      if (signal) {
        reject(new Error(`Next.js build stopped by ${signal}.`));
        return;
      }
      resolve(code ?? 1);
    });
  });
}

async function removeStandaloneEnvironmentFiles() {
  let entries;
  try {
    entries = await readdir(standaloneDirectory, { withFileTypes: true });
  } catch (error) {
    if (error?.code === "ENOENT") return;
    throw error;
  }

  const envFiles = entries
    .filter((entry) => entry.isFile() && /^\.env(?:\..*)?$/.test(entry.name))
    .map((entry) => rm(join(standaloneDirectory, entry.name), { force: true }));
  await Promise.all(envFiles);
}

let exitCode = 1;
try {
  exitCode = await runBuild();
} finally {
  // Next's standalone output copies root .env files. Runtime secrets must come
  // from the hosting environment, never from a generated deployment artifact.
  await removeStandaloneEnvironmentFiles();
}

process.exitCode = exitCode;
