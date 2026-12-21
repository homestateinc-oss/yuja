// CLI: npm run ingest [-- --only=osm_nominatim,ticketmaster] [--force] [--osm-file=data/osm-venues.json]
import { runIngest } from "../lib/ingest/run";
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1];
const alias: Record<string, string> = { osm: "osm_nominatim", tm: "ticketmaster", census: "census_acs", ics: "ics_calendars" };
runIngest({
  only: arg("only")?.split(",").map((s) => alias[s] || s),
  force: process.argv.includes("--force"),
  osmFromFile: arg("osm-file"),
  googleFromFile: arg("google-file"),
}).then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
