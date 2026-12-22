// Fetch Korean-relevant venues from OpenStreetMap (Nominatim) into data/osm-venues.json.
// `npm run ingest` uses the same module; this standalone runner is handy for
// re-seeding without touching events or other sources.
import { writeFileSync, mkdirSync } from "node:fs";
import { ingestNominatim } from "../lib/ingest/nominatim";
(async () => {
  const areaIds = process.argv.find((a) => a.startsWith("--areas="))?.slice(8).split(",");
  const tile = process.argv.find((a) => a.startsWith("--tile="))?.slice(7);
  const out = process.argv.find((a) => a.startsWith("--out="))?.slice(6) || "data/osm-venues.json";
  const { venues, requests } = await ingestNominatim({ areaIds, log: console.log, tileDeg: tile ? +tile : undefined, skipBrands: process.argv.includes("--skip-brands"),
    queries: process.argv.find((a) => a.startsWith("--queries="))?.slice(10).split(","),
    // write partial results after every area so an interrupted run isn't lost
    onProgress: (v) => { mkdirSync("data", { recursive: true }); writeFileSync(out, JSON.stringify({ fetchedAt: new Date().toISOString(), partial: true, venues: v })); } });
  mkdirSync("data", { recursive: true });
  writeFileSync(out, JSON.stringify({ fetchedAt: new Date().toISOString(), requests, venues }, null, 1));
  console.log(`wrote ${venues.length} venues (${requests} requests)`);
})().catch((e) => { console.error(e); process.exit(1); });
