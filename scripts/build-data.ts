// Runs before `next build`. data/db.json is not committed, so a fresh checkout
// (e.g. a Vercel deploy) rebuilds it here from the committed OSM snapshots and
// curated list. Fully offline: curated places come from data/geocode-cache.json.
import { existsSync, rmSync } from "node:fs";
import { runIngest } from "../lib/ingest/run";

const OSM_FILES = [
  "data/osm-venues-pass1.json",
  "data/osm-venues-pass2.json",
  "data/osm-venues-annandale.json",
  "data/osm-venues-pass3.json",
  "data/osm-venues-nova.json",
  "data/osm-venues-nightlife.json",
].filter((f) => existsSync(f));

process.env.JSON_STORE_WRITABLE = "1"; // the build step is the one place a serverless host can write

async function main() {
  if (existsSync("data/db.json") && !process.argv.includes("--force")) {
    console.log("[build-data] data/db.json exists, keeping it (pass --force to rebuild)");
    return;
  }
  rmSync("data/db.json", { force: true }); // --force means a clean rebuild, not a merge
  console.log(`[build-data] building data/db.json from ${OSM_FILES.length} OSM snapshot(s)`);
  // Google results are never committed. They come either from a local, gitignored
  // file, or (GOOGLE_DISCOVERY_AT_BUILD=1 + GOOGLE_PLACES_API_KEY set on the host)
  // fresh from the API on each deploy, which costs Google API calls every build.
  const googleFile = existsSync("data/google-venues.json") ? "data/google-venues.json" : undefined;
  const googleLive = !googleFile && process.env.GOOGLE_DISCOVERY_AT_BUILD === "1" && !!process.env.GOOGLE_PLACES_API_KEY;
  if (googleLive) process.env.GOOGLE_ENRICH = "0"; // discovery only: keeps per-deploy API cost down
  await runIngest({
    only: ["curated", "osm_nominatim", ...(googleFile || googleLive ? ["google_places"] : [])],
    force: true,
    osmFromFile: OSM_FILES.join(","),
    googleFromFile: googleFile,
    log: (s) => console.log(`[build-data] ${s}`),
  });
}

main().catch((e) => { console.error(e); process.exit(1); });
