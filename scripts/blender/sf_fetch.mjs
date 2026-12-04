import fs from "node:fs";
import path from "node:path";
const env = fs.readFileSync(new URL("../../.env.local", import.meta.url), "utf8");
const TOKEN = /SKETCHFAB_API_TOKEN=(\S+)/.exec(env)?.[1];
const H = { Authorization: `Token ${TOKEN}` };
const HERO = path.join(process.cwd(), "public", "models", "hero");

// category -> {q, kw, maxFaces}
const CATS = {
  cooling_tower: { q: "cooling tower power plant", kw: ["cooling", "tower", "power"], maxFaces: 300000 },
  cargo_ship:    { q: "container cargo ship", kw: ["ship", "cargo", "container", "vessel", "freighter", "tanker"], maxFaces: 500000 },
  office_hq:     { q: "modern office building", kw: ["office", "building", "tower", "headquarter"], maxFaces: 400000 },
  silo:          { q: "grain silo industrial", kw: ["silo"], maxFaces: 200000 },
  sts_crane:     { q: "gantry container crane port", kw: ["crane", "gantry", "container", "port"], maxFaces: 400000 },
  reach_stacker: { q: "reach stacker container handler", kw: ["stacker", "handler", "reach"], maxFaces: 400000 },
};
const rel = (n, kw) => { n = (n || "").toLowerCase(); return kw.some((k) => n.includes(k)); };

async function jget(url) {
  for (let i = 0; i < 4; i++) { try { const r = await fetch(url, { headers: H, signal: AbortSignal.timeout(25000) }); return { status: r.status, body: await r.json() }; } catch { await new Promise((r) => setTimeout(r, 1500 * (i + 1))); } }
  return { status: 0, body: {} };
}
async function search(q, license) {
  const url = `https://api.sketchfab.com/v3/search?type=models&downloadable=true&q=${encodeURIComponent(q)}&license=${license}&count=24&sort_by=-likeCount`;
  return (await jget(url)).body.results || [];
}
async function dl(url, dest) {
  for (let i = 0; i < 4; i++) { try { const r = await fetch(url, { signal: AbortSignal.timeout(240000) }); if (!r.ok) throw new Error("s" + r.status); fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer())); return fs.statSync(dest).size; } catch (e) { if (i === 3) throw e; await new Promise((r) => setTimeout(r, 2000 * (i + 1))); } }
}

const manifest = [];
for (const [key, c] of Object.entries(CATS)) {
  let cands = [];
  for (const lic of ["cc0", "by"]) {
    for (const m of await search(c.q, lic)) {
      if (m.isDownloadable && rel(m.name, c.kw) && (m.faceCount || 0) > 200 && (m.faceCount || 0) < c.maxFaces) {
        cands.push({ ...m, lic });
      }
    }
  }
  // prefer cc0, then moderate polycount
  cands.sort((a, b) => (a.lic === "cc0" ? -1 : 1) - (b.lic === "cc0" ? -1 : 1) || a.faceCount - b.faceCount);
  let ok = false;
  for (const m of cands.slice(0, 3)) {
    const d = await jget(`https://api.sketchfab.com/v3/models/${m.uid}/download`);
    const glb = d.body?.glb?.url;
    if (!glb) continue;
    const dir = path.join(HERO, key); fs.mkdirSync(dir, { recursive: true });
    try {
      const size = await dl(glb, path.join(dir, `${key}.glb`));
      manifest.push({ key, name: m.name, uid: m.uid, license: m.lic === "cc0" ? "CC0" : "CC-BY",
        author: m.user?.displayName, attribution_required: m.lic !== "cc0", faces: m.faceCount,
        mb: +(size / 1048576).toFixed(1), source: `https://sketchfab.com/3d-models/${m.uid}` });
      console.log(`${key.padEnd(14)} ${m.name} [${m.lic}] faces=${m.faceCount} -> ${(size/1048576).toFixed(1)}MB`);
      ok = true; break;
    } catch (e) { console.log(key, "dl fail", e.message); }
  }
  if (!ok) console.log(`${key.padEnd(14)} NONE downloadable`);
}
fs.writeFileSync(path.join(HERO, "SKETCHFAB_MANIFEST.json"), JSON.stringify(manifest, null, 2));
console.log("wrote SKETCHFAB_MANIFEST.json,", manifest.length, "assets");
