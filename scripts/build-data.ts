// Runs before `next build`. data/db.json is not committed, so a fresh checkout
// (e.g. a Vercel deploy) rebuilds it here from the committed OSM snapshots and
// curated list. Fully offline: curated places come from data/geocode-cache.json.
import { existsSync } from "node:fs";
import { runIngest } from "../lib/ingest/run";

const OSM_FILES = [
  "data/osm-venues-pass1.json",
  "data/osm-venues-pass2.json",
  "data/osm-venues-annandale.json",
  "data/osm-venues-pass3.json",
].filter((f) => existsSync(f));

process.env.JSON_STORE_WRITABLE = "1"; // the build step is the one place a serverless host can write

async function main() {
  if (existsSync("data/db.json") && !process.argv.includes("--force")) {
    console.log("[build-data] data/db.json exists, keeping it (pass --force to rebuild)");
    return;
  }
  console.log(`[build-data] building data/db.json from ${OSM_FILES.length} OSM snapshot(s)`);
  await runIngest({
    only: ["curated", "osm_nominatim"],
    force: true,
    osmFromFile: OSM_FILES.join(","),
    log: (s) => console.log(`[build-data] ${s}`),
  });
}

main().catch((e) => { console.error(e); process.exit(1); });
