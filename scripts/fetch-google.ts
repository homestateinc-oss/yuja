// Discover Korean businesses via Google Places Text Search into data/google-venues.json
// (gitignored: Google's terms forbid redistributing Places content).
//   GOOGLE_PLACES_API_KEY=... npx tsx scripts/fetch-google.ts [--areas=a,b] [--pages=2]
import { mkdirSync, writeFileSync } from "node:fs";
import { discoverGooglePlaces } from "../lib/ingest/google-discovery";

const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1];
(async () => {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) throw new Error("Set GOOGLE_PLACES_API_KEY");
  const out = arg("out") || "data/google-venues.json";
  const { venues, requests } = await discoverGooglePlaces({
    apiKey,
    areaIds: arg("areas")?.split(","),
    maxPages: arg("pages") ? +arg("pages")! : undefined,
  });
  mkdirSync("data", { recursive: true });
  writeFileSync(out, JSON.stringify({ fetchedAt: new Date().toISOString(), requests, venues }, null, 1));
  console.log(`wrote ${venues.length} venues (${requests} requests) to ${out}`);
})().catch((e) => { console.error(e); process.exit(1); });
