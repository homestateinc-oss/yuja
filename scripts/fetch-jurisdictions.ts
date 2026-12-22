// Fill data/jurisdiction-cache.json with the county / independent city / borough
// of every venue, via Nominatim reverse geocoding (1 request per second).
//   NODE_USE_ENV_PROXY=1 npx tsx scripts/fetch-jurisdictions.ts [--region=dc]
import { writeFileSync } from "node:fs";
import { reverseAddress } from "../lib/ingest/nominatim";
import { JURISDICTION_CACHE, jKey, jurisdictionFrom, readJurisdictionCache } from "../lib/jurisdiction";
import { loadDb } from "../lib/store";

const region = process.argv.find((a) => a.startsWith("--region="))?.split("=")[1];
(async () => {
  const db = await loadDb();
  const cache = { ...readJurisdictionCache() };
  const todo = db.venues.filter((v) => (!region || v.region === region) && !(jKey(v.lat, v.lng) in cache));
  console.log(`${todo.length} venues to look up`);
  let n = 0;
  for (const v of todo) {
    const a = await reverseAddress(v.lat, v.lng);
    cache[jKey(v.lat, v.lng)] = a ? jurisdictionFrom(a) : null;
    if (++n % 25 === 0) {
      writeFileSync(JURISDICTION_CACHE, JSON.stringify(cache, null, 0));
      console.log(`  ${n}/${todo.length}`);
    }
  }
  writeFileSync(JURISDICTION_CACHE, JSON.stringify(cache, null, 0));
  console.log(`done: ${Object.keys(cache).length} cached`);
})().catch((e) => { console.error(e); process.exit(1); });
