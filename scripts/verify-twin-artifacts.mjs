import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const productionModel = "public/terravyr_twin.glb";
const nextModel = "public/terravyr_twin_next.glb";
const nextManifest = "public/terravyr_twin_next.manifest.json";

function fail(message) {
  console.error(`TWIN_ARTIFACT_CHECK_FAILED ${message}`);
  process.exit(1);
}

function gitChanged(file) {
  const output = execFileSync("git", ["status", "--short", "--", file], { encoding: "utf8" }).trim();
  return output.length > 0;
}

if (gitChanged(productionModel)) {
  fail(`${productionModel} has changed`);
}

if (!existsSync(nextManifest)) {
  fail(`${nextManifest} is missing`);
}

const manifest = JSON.parse(readFileSync(nextManifest, "utf8"));
for (const key of ["generatorVersion", "seed", "buildProfile", "config", "model", "statistics", "validation"]) {
  if (!(key in manifest)) {
    fail(`manifest missing required key: ${key}`);
  }
}

if (manifest.model !== nextModel && manifest.model !== path.resolve(nextModel)) {
  fail(`manifest model must point to ${nextModel}`);
}

if (existsSync(nextModel)) {
  const fileSizeMB = statSync(nextModel).size / 1048576;
  const budget = Number(manifest.statistics?.budgetFileSizeMB ?? manifest.statistics?.maxFileSizeMB ?? 0);
  if (budget > 0 && fileSizeMB > budget) {
    fail(`${nextModel} is ${fileSizeMB.toFixed(2)}MB, above ${budget}MB budget`);
  }
}

console.log("TWIN_ARTIFACT_CHECK_PASSED");
