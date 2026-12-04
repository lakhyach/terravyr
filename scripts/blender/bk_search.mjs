import fs from "node:fs";
const env = fs.readFileSync(new URL("../../.env.local", import.meta.url), "utf8");
const KEY = /BLENDERKIT_API_KEY=(\S+)/.exec(env)?.[1];

// remaining categories -> [queries], relevance keywords
const CATS = {
  office_hq:      { q: ["office building modern", "corporate building", "skyscraper building"], kw: ["office", "building", "tower", "corporate", "headquarter"] },
  cooling_tower:  { q: ["cooling tower power plant", "nuclear cooling tower", "power plant"], kw: ["cooling tower", "power plant", "nuclear", "chimney stack"] },
  silo:           { q: ["grain silo", "cement silo", "industrial silo"], kw: ["silo"] },
  substation:     { q: ["electrical substation", "power transformer", "high voltage"], kw: ["substation", "transformer", "voltage", "electric"] },
  water_treatment:{ q: ["water treatment plant", "sewage tank", "clarifier"], kw: ["water", "treatment", "sewage", "clarifier", "tank"] },
  cargo_ship2:    { q: ["container ship", "cargo vessel", "freight ship"], kw: ["ship", "vessel", "container", "cargo", "freighter", "tanker"] },
  locomotive:     { q: ["diesel locomotive", "freight train engine", "cargo train"], kw: ["locomotive", "train", "engine", "diesel"] },
  freight_wagon:  { q: ["freight wagon", "railway wagon", "train car container"], kw: ["wagon", "freight", "railcar", "train car", "container car"] },
  reach_stacker:  { q: ["reach stacker", "container handler", "straddle carrier"], kw: ["reach stacker", "stacker", "container handler", "straddle"] },
  semi_truck2:    { q: ["semi truck trailer", "articulated lorry", "cargo truck"], kw: ["truck", "trailer", "lorry", "semi"] },
  tanker_truck:   { q: ["tanker truck", "fuel truck", "oil tanker truck"], kw: ["tanker", "fuel truck", "oil truck"] },
  pipeline:       { q: ["industrial pipes pipeline", "oil pipeline", "pipe rack"], kw: ["pipe", "pipeline"] },
  gantry_crane2:  { q: ["gantry crane container port", "ship to shore crane", "harbor crane"], kw: ["gantry", "container crane", "port crane", "harbor", "sts"] },
};

async function search(q) {
  const url = `https://www.blenderkit.com/api/v1/search/?query=${encodeURIComponent(q)}+asset_type:model&page_size=60`;
  for (let i = 0; i < 4; i++) {
    try { const r = await fetch(url, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(20000) }); if (!r.ok) return []; return (await r.json()).results || []; }
    catch { await new Promise((res) => setTimeout(res, 1500 * (i + 1))); }
  }
  return [];
}
const rel = (name, kw) => { const n = (name || "").toLowerCase(); return kw.some((k) => n.includes(k.toLowerCase())); };
function score(a, kw) {
  let s = 0;
  if (a.license === "cc_zero") s += 40; else if (a.license === "cc_by") s += 32; else if (a.license === "royalty_free") s += 26;
  const fc = a.faceCount || 0;
  if (fc > 300 && fc < 500000) s += 30; else if (fc >= 500000 && fc < 2000000) s += 8; else if (fc >= 2000000) s -= 40;
  if (rel(a.name, kw)) s += 45;
  s += Math.min((a.score || 0) / 100, 15);
  return s;
}

const out = {};
for (const [cat, { q, kw }] of Object.entries(CATS)) {
  const seen = new Map();
  for (const query of q) {
    for (const a of await search(query)) {
      if (a.assetType === "model" && a.canDownload && rel(a.name, kw)) seen.set(a.assetBaseId, a);
    }
  }
  const ranked = [...seen.values()].map((a) => ({ a, s: score(a, kw) })).sort((x, y) => y.s - x.s);
  out[cat] = ranked.slice(0, 4).map(({ a, s }) => ({ score: +s.toFixed(1), name: a.name, id: a.assetBaseId, license: a.license, faceCount: a.faceCount }));
  const t = out[cat][0];
  console.log(`${cat.padEnd(16)} cand=${ranked.length} -> ${t ? `${t.name} [${t.license}] faces=${t.faceCount}` : "NONE"}`);
}
fs.writeFileSync(new URL("./bk_candidates.json", import.meta.url), JSON.stringify(out, null, 2));
console.log("wrote bk_candidates.json");
