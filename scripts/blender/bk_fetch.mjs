import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
const env = fs.readFileSync(new URL("../../.env.local", import.meta.url), "utf8");
const KEY = /BLENDERKIT_API_KEY=(\S+)/.exec(env)?.[1];
const HERO = path.join(process.cwd(), "public", "models", "hero");
fs.mkdirSync(HERO, { recursive: true });

// key -> {id, name, license}
const PICKS = {
  factory: { id: "c53cc966-c299-4c82-9fde-ea2e4dc98528", name: "Old Factory", license: "cc_zero" },
  warehouse: { id: "2de66f30-d5ea-4ce8-8c47-e3aaac73a2b4", name: "Small warehouse with office", license: "royalty_free" },
  cargo_ship: { id: "9890abed-1445-4f2e-ae96-7f2472ff2378", name: "Heavy Duty Cargo Freighter", license: "royalty_free" },
  tower_crane: { id: "affefb16-ab20-4215-b803-a9f9f4d771d2", name: "Tower Crane", license: "royalty_free" },
  wind_turbine: { id: "7bb3a815-e4ff-421f-991a-0398cb206996", name: "Multibladed wind turbine 01", license: "royalty_free" },
  forklift: { id: "e130bcae-b9cd-43d5-a1ba-46a1654a7749", name: "Forklift Truck", license: "royalty_free" },
  storage_tank: { id: "7f4a531a-7a83-4e59-9442-17d6424d39ed", name: "Propane Tank Dirty", license: "royalty_free" },
};

async function jfetch(url) {
  for (let i = 0; i < 4; i++) {
    try { const r = await fetch(url, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(30000) }); return await r.json(); }
    catch { await new Promise((r) => setTimeout(r, 1500 * (i + 1))); }
  }
  throw new Error("fetch failed " + url);
}
async function dl(url, dest) {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(180000) });
      if (!r.ok) throw new Error("status " + r.status);
      fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer())); return fs.statSync(dest).size;
    } catch (e) { if (i === 3) throw e; await new Promise((r) => setTimeout(r, 2000 * (i + 1))); }
  }
}

const manifest = [];
for (const [key, p] of Object.entries(PICKS)) {
  const s = await jfetch(`https://www.blenderkit.com/api/v1/search/?query=asset_base_id:${p.id}&page_size=1`);
  const a = (s.results || [])[0];
  if (!a) { console.log(key, "NOT FOUND"); continue; }
  const files = a.files || [];
  const f = files.find((x) => x.fileType === "resolution_0_5K") || files.find((x) => x.fileType === "resolution_1K") || files.find((x) => x.fileType === "blend");
  const resolved = await jfetch(`${f.downloadUrl}?scene_uuid=${crypto.randomUUID()}`);
  const fileUrl = resolved.filePath;
  const dir = path.join(HERO, key); fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, `${key}.blend`);
  const size = await dl(fileUrl, dest);
  manifest.push({ key, name: a.name, assetBaseId: p.id, license: a.license,
    author: a.author?.fullName || a.author?.firstName, res: f.fileType, mb: +(size / 1048576).toFixed(1),
    source: `https://www.blenderkit.com/asset-gallery-detail/${p.id}/` });
  console.log(`${key.padEnd(14)} ${a.name} [${a.license}] ${f.fileType} -> ${(size/1048576).toFixed(1)}MB`);
}
fs.writeFileSync(path.join(HERO, "MANIFEST.json"), JSON.stringify(manifest, null, 2));
console.log("wrote hero MANIFEST.json,", manifest.length, "assets");
