import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

// County / independent city / borough for each venue, from OpenStreetMap reverse
// geocoding (scripts/fetch-jurisdictions.ts). Cached in a committed file so the
// build stays offline. Keyed by coordinates rounded to 5 decimals (~1 m).

export const JURISDICTION_CACHE = path.join(process.cwd(), "data", "jurisdiction-cache.json");
export const jKey = (lat: number, lng: number) => `${lat.toFixed(5)},${lng.toFixed(5)}`;

const NYC_BOROUGHS: Record<string, string> = {
  "New York County": "Manhattan",
  "Kings County": "Brooklyn",
  "Queens County": "Queens",
  "Bronx County": "The Bronx",
  "Richmond County": "Staten Island",
};

/** Turn a Nominatim address into a display jurisdiction, with its state. */
export function jurisdictionFrom(a: Record<string, string>): { name: string; state: string } | null {
  const state = a["ISO3166-2-lvl4"]?.replace("US-", "") || a.state || "";
  if (state === "DC" || a.state === "District of Columbia") return { name: "Washington, D.C.", state: "DC" };
  const county = a.county;
  if (county && NYC_BOROUGHS[county]) return { name: NYC_BOROUGHS[county], state: "NY" };
  if (county) return { name: county, state };
  // Virginia's independent cities (Alexandria, Falls Church, Fairfax…) have no county.
  const city = a.city || a.town;
  if (city) return { name: state === "VA" ? `City of ${city.replace(/^City of /, "")}` : city, state };
  return null;
}

let cache: Record<string, { name: string; state: string } | null> | null = null;
export function readJurisdictionCache() {
  if (!cache) {
    cache = existsSync(JURISDICTION_CACHE) ? JSON.parse(readFileSync(JURISDICTION_CACHE, "utf8")) : {};
  }
  return cache!;
}
export function resetJurisdictionCache() { cache = null; }
