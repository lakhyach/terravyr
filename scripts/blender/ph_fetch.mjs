// Poly Haven (CC0) texture fetcher for the Terravyr twin.
// Picks one asset per material category, downloads 1K maps, writes a manifest.
import fs from "node:fs";
import path from "node:path";

const OUT = path.join(process.cwd(), "public", "textures", "twin");
fs.mkdirSync(OUT, { recursive: true });

// category -> ordered candidate asset IDs (well-known Poly Haven CC0 textures).
const WANT = {
  concrete: ["concrete_floor_02", "concrete_wall_008", "concrete_layers_02", "rough_concrete"],
  asphalt: ["asphalt_02", "asphalt_04", "asphalt_track"],
  metal: ["corrugated_iron_02", "metal_plate", "metal_plate_02"],
  steel: ["rusty_metal_02", "metal_grate_rusty", "sheet_metal_01"],
  grass: ["aerial_grass_rock", "grass_medium_01", "coast_grass_01"],
  gravel: ["gravel_road", "gravel_02", "gravelly_sand"],
};

const MAPS = { diff: ["Diffuse", "diff", "albedo", "col"], nor: ["nor_gl"], rough: ["Rough", "rough"], arm: ["arm"], ao: ["AO", "ao"] };

async function j(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

async function pick(category, ids) {
  for (const id of ids) {
    try {
      const files = await j(`https://api.polyhaven.com/files/${id}`);
      const info = await j(`https://api.polyhaven.com/info/${id}`);
      return { id, files, info };
    } catch { /* try next */ }
  }
  return null;
}

function findMap(files, keys, res = "1k") {
  for (const k of keys) {
    const node = files[k];
    if (!node) continue;
    const r = node[res] || node["2k"] || node["1k"];
    if (!r) continue;
    const fmt = r.jpg || r.png || (r.exr ? null : null);
    if (fmt && fmt.url) return { url: fmt.url, ext: r.jpg ? "jpg" : "png" };
    // sometimes format nested differently
    for (const fk of Object.keys(r)) if (r[fk]?.url) return { url: r[fk].url, ext: fk };
  }
  return null;
}

async function download(url, dest) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  const buf = Buffer.from(await r.arrayBuffer());
  fs.writeFileSync(dest, buf);
  return buf.length;
}

const manifest = [];
for (const [cat, ids] of Object.entries(WANT)) {
  const chosen = await pick(cat, ids);
  if (!chosen) { console.log(`MISS ${cat}: none of ${ids.join(",")}`); continue; }
  const dir = path.join(OUT, cat);
  fs.mkdirSync(dir, { recursive: true });
  const got = {};
  for (const [role, keys] of Object.entries(MAPS)) {
    const m = findMap(chosen.files, keys, "1k");
    if (!m) continue;
    const dest = path.join(dir, `${role}.${m.ext}`);
    try { const n = await download(m.url, dest); got[role] = `${role}.${m.ext} (${(n/1024).toFixed(0)}KB)`; }
    catch (e) { console.log(`  dl fail ${cat}/${role}: ${e.message}`); }
  }
  manifest.push({
    category: cat, id: chosen.id, license: "CC0",
    authors: Object.keys(chosen.info?.authors || {}),
    url: `https://polyhaven.com/a/${chosen.id}`, maps: got,
  });
  console.log(`OK ${cat} -> ${chosen.id} : ${Object.keys(got).join(", ")}`);
}

fs.writeFileSync(path.join(OUT, "MANIFEST.json"), JSON.stringify(manifest, null, 2));
console.log("MANIFEST written:", manifest.length, "categories");
