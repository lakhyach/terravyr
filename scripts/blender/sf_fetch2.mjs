import fs from "node:fs";
import path from "node:path";
const env = fs.readFileSync(new URL("../../.env.local", import.meta.url), "utf8");
const TOKEN = /SKETCHFAB_API_TOKEN=(\S+)/.exec(env)?.[1];
const H = { Authorization: `Token ${TOKEN}` };
const HERO = path.join(process.cwd(), "public", "models", "hero");

const CATS = {
  cooling_tower: { q: "cooling tower", kw: ["cooling"], no: ["glasses", "bottle"], maxFaces: 120000 },
  cargo_ship:    { q: "cargo ship vessel freighter", kw: ["ship", "vessel", "freighter", "tanker", "boat"], no: ["container", "pants", "bike", "airship", "spaceship", "air ship", "space"], maxFaces: 200000 },
  sts_crane:     { q: "port container crane", kw: ["crane", "gantry"], no: ["clock"], maxFaces: 200000 },
  reach_stacker: { q: "reach stacker forklift", kw: ["stacker", "forklift", "loader"], no: [], maxFaces: 200000 },
};
const rel = (n, c) => { n = (n || "").toLowerCase(); return c.kw.some((k) => n.includes(k)) && !c.no.some((k) => n.includes(k)); };

async function jget(url) {
  for (let i = 0; i < 3; i++) { try { const r = await fetch(url, { headers: H, signal: AbortSignal.timeout(25000) }); return (await r.json()); } catch { await new Promise((r) => setTimeout(r, 1200 * (i + 1))); } }
  return {};
}
async function dl(url, dest) {
  const r = await fetch(url, { signal: AbortSignal.timeout(150000) });
  if (!r.ok) throw new Error("s" + r.status);
  fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer())); return fs.statSync(dest).size;
}

const man = fs.existsSync(path.join(HERO, "SKETCHFAB_MANIFEST.json")) ? JSON.parse(fs.readFileSync(path.join(HERO, "SKETCHFAB_MANIFEST.json"), "utf8")) : [];
const key = process.argv[2];
const c = CATS[key];
if (!c) { console.log("usage: node sf_fetch2.mjs <category>"); process.exit(0); }
let cands = [];
for (const lic of ["cc0", "by"]) {
  const res = (await jget(`https://api.sketchfab.com/v3/search?type=models&downloadable=true&q=${encodeURIComponent(c.q)}&license=${lic}&count=24&sort_by=-likeCount`)).results || [];
  for (const m of res) if (m.isDownloadable && rel(m.name, c) && (m.faceCount || 0) > 200 && (m.faceCount || 0) < c.maxFaces) cands.push({ ...m, lic });
}
cands.sort((a, b) => (a.lic === "cc0" ? 0 : 1) - (b.lic === "cc0" ? 0 : 1) || a.faceCount - b.faceCount);
console.log(key, "candidates:", cands.slice(0, 5).map((m) => `${m.name}[${m.lic}/${m.faceCount}]`).join(" | ") || "none");
let ok = false;
for (const m of cands.slice(0, 4)) {
  const d = await jget(`https://api.sketchfab.com/v3/models/${m.uid}/download`);
  const glb = d?.glb?.url; if (!glb) continue;
  const dir = path.join(HERO, key); fs.mkdirSync(dir, { recursive: true });
  try {
    const size = await dl(glb, path.join(dir, `${key}.glb`));
    const entry = { key, name: m.name, uid: m.uid, license: m.lic === "cc0" ? "CC0" : "CC-BY", author: m.user?.displayName, attribution_required: m.lic !== "cc0", faces: m.faceCount, mb: +(size / 1048576).toFixed(1), source: `https://sketchfab.com/3d-models/${m.uid}` };
    const idx = man.findIndex((x) => x.key === key); if (idx >= 0) man[idx] = entry; else man.push(entry);
    console.log(`OK ${key} ${m.name} [${m.lic}] faces=${m.faceCount} -> ${(size/1048576).toFixed(1)}MB`);
    ok = true; break;
  } catch (e) { console.log(key, "dl fail", m.name, e.message); }
}
if (!ok) console.log(key, "NONE downloaded");
fs.writeFileSync(path.join(HERO, "SKETCHFAB_MANIFEST.json"), JSON.stringify(man, null, 2));
