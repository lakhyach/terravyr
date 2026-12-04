import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
const env = fs.readFileSync(new URL("../../.env.local", import.meta.url), "utf8");
const KEY = /BLENDERKIT_API_KEY=(\S+)/.exec(env)?.[1];
const HERO = path.join(process.cwd(), "public", "models", "hero");

const PICKS = {
  locomotive: { id: "d9962331-e0e4-4442-b3e1-43a90788130d", name: "SD70 Union Pacific Locomotive", license: "royalty_free" },
  pipes: { id: "aa9e0923-6ea0-4af7-bd8a-939da192a930", name: "Modular Industrial Pipes 01", license: "cc_zero" },
  electric_box: { id: "8073f8a9-e553-452f-9253-993dbba7f782", name: "White Electric box", license: "cc_zero" },
};

async function jfetch(url) {
  for (let i = 0; i < 4; i++) { try { const r = await fetch(url, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(30000) }); return await r.json(); } catch { await new Promise((r) => setTimeout(r, 1500 * (i + 1))); } }
  throw new Error("fetch failed");
}
async function dl(url, dest) {
  for (let i = 0; i < 4; i++) { try { const r = await fetch(url, { signal: AbortSignal.timeout(180000) }); if (!r.ok) throw new Error("s" + r.status); fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer())); return fs.statSync(dest).size; } catch (e) { if (i === 3) throw e; await new Promise((r) => setTimeout(r, 2000 * (i + 1))); } }
}

const man = JSON.parse(fs.readFileSync(path.join(HERO, "MANIFEST.json"), "utf8"));
for (const [key, p] of Object.entries(PICKS)) {
  const s = await jfetch(`https://www.blenderkit.com/api/v1/search/?query=asset_base_id:${p.id}&page_size=1`);
  const a = (s.results || [])[0];
  if (!a) { console.log(key, "NOT FOUND"); continue; }
  const files = a.files || [];
  const f = files.find((x) => x.fileType === "resolution_0_5K") || files.find((x) => x.fileType === "resolution_1K") || files.find((x) => x.fileType === "blend");
  const resolved = await jfetch(`${f.downloadUrl}?scene_uuid=${crypto.randomUUID()}`);
  const dir = path.join(HERO, key); fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, `${key}.blend`);
  const size = await dl(resolved.filePath, dest);
  man.push({ key, name: a.name, assetBaseId: p.id, license: a.license, author: a.author?.fullName || a.author?.firstName, res: f.fileType, mb: +(size / 1048576).toFixed(1), source: `https://www.blenderkit.com/asset-gallery-detail/${p.id}/` });
  console.log(`${key.padEnd(14)} ${a.name} [${a.license}] ${f.fileType} -> ${(size/1048576).toFixed(1)}MB`);
}
fs.writeFileSync(path.join(HERO, "MANIFEST.json"), JSON.stringify(man, null, 2));
console.log("updated hero MANIFEST.json");
