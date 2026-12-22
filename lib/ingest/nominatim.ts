import { AREAS, REGIONS, areaFor, regionFor } from "../regions";
import { categoryFromOsm, isNonVenue, koreanRelevance, koreatownOf } from "../relevance";
import type { Venue } from "../types";
import { nowIso, sleep } from "../util";

// OpenStreetMap via Nominatim. Free, no key, ODbL-licensed.
// Usage policy (https://operations.osmfoundation.org/policies/nominatim/):
//   max 1 request/second, identifying User-Agent, cache results, no heavy bulk use.
// We stay well inside that: ~1.1 s between requests, a bounded number of
// category queries per area, and results are cached in the database. The
// refresh interval is weekly by default — OSM POI data changes slowly.

const BASE = process.env.NOMINATIM_URL || "https://nominatim.openstreetmap.org";
const UA = process.env.NOMINATIM_USER_AGENT || "k-social-radar/0.1 (self-hosted community map)";
const DELAY = 1100;

const CATEGORY_QUERIES = [
  "restaurant",
  "cafe",
  "bakery",
  "supermarket",
  "karaoke",
  "bar",
  "church",
  "community centre",
  "fitness centre",
  "dance",
  "beauty",
  "cosmetics",
  "pub",
];
const BRAND_QUERIES = ["H Mart", "Lotte Plaza Market", "Paris Baguette", "Tous les Jours", "Bonchon", "Korean"];

interface NomResult {
  place_id: number;
  osm_type: string;
  osm_id: number;
  lat: string;
  lon: string;
  category: string;
  type: string;
  name: string;
  display_name: string;
  address?: Record<string, string>;
  extratags?: Record<string, string> | null;
  namedetails?: Record<string, string> | null;
}

async function search(q: string, bbox: number[], exclude: number[]): Promise<NomResult[]> {
  const p = new URLSearchParams({
    q,
    format: "jsonv2",
    limit: "50",
    viewbox: bbox.join(","),
    bounded: "1",
    extratags: "1",
    addressdetails: "1",
    namedetails: "1",
  });
  if (exclude.length) p.set("exclude_place_ids", exclude.slice(-400).join(","));
  // Timeout + bounded retry: a hung connection must not stall the whole sweep.
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(`${BASE}/search?${p}`, { headers: { "User-Agent": UA, "Accept-Language": "en" }, signal: AbortSignal.timeout(30_000) });
      if (res.status === 429 || res.status >= 500) throw new Error(`Nominatim ${res.status}`);
      if (!res.ok) throw new Error(`Nominatim ${res.status} for "${q}"`);
      return (await res.json()) as NomResult[];
    } catch (e) {
      if (attempt >= 2) throw e;
      await sleep(5000 * (attempt + 1));
    }
  }
}

function toVenue(r: NomResult, retrievedAt: string): Venue | null {
  if (!r.name || isNonVenue(r.name, r.category)) return null;
  const tags = { ...(r.extratags || {}), "name:ko": r.namedetails?.["name:ko"], brand: r.extratags?.brand };
  const rel = koreanRelevance(r.name, tags, {
    koreatown: koreatownOf(r.address as Record<string, string | undefined>),
    category: categoryFromOsm(r.category, r.type, r.name),
  });
  if (!rel || rel.score < 0.7) return null;
  const lat = parseFloat(r.lat);
  const lng = parseFloat(r.lon);
  const region = regionFor(lng, lat);
  if (!region) return null;
  const a = r.address || {};
  const street = [a.house_number, a.road].filter(Boolean).join(" ");
  const city = a.city || a.town || a.village || a.borough || a.suburb || a.hamlet;
  const address = [street, city, a.state ? `${a.state} ${a.postcode || ""}`.trim() : a.postcode].filter(Boolean).join(", ");
  let category = categoryFromOsm(r.category, r.type, r.name);
  if (category === "other" && rel.reason.includes("supermarket")) category = "market";
  const ex = r.extratags || {};
  const osmUrl = `https://www.openstreetmap.org/${r.osm_type}/${r.osm_id}`;
  return {
    id: `osm-${r.osm_type[0]}${r.osm_id}`,
    name: r.name,
    nameLocal: r.namedetails?.["name:ko"],
    category,
    region,
    areaId: areaFor(lng, lat, region)?.id,
    address: address || undefined,
    city,
    state: a.state,
    zip: a.postcode,
    lat,
    lng,
    website: ex.website || ex["contact:website"] || undefined,
    phone: ex.phone || ex["contact:phone"] || undefined,
    openingHours: ex.opening_hours || undefined,
    cuisine: ex.cuisine || undefined,
    relevanceReason: rel.reason,
    koreanRelevance: rel.score,
    youngAdultProgramming: null,
    popularity: null,
    footTraffic: null,
    provenance: [
      { source: "OpenStreetMap (Nominatim)", sourceUrl: osmUrl, license: "ODbL 1.0 © OpenStreetMap contributors", retrievedAt, status: "recent" },
    ],
    verified: false,
    firstSeen: retrievedAt,
    lastUpdated: retrievedAt,
  };
}

export async function ingestNominatim(opts: { areaIds?: string[]; log?: (s: string) => void; maxPages?: number; tileDeg?: number; skipBrands?: boolean; queries?: string[]; onProgress?: (venues: Venue[]) => void } = {}) {
  const log = opts.log || (() => {});
  const maxPages = opts.maxPages ?? 2;
  const out = new Map<string, Venue>();
  const retrievedAt = nowIso();
  let requests = 0;
  const areas = AREAS.filter((a) => !opts.areaIds || opts.areaIds.includes(a.id));
  for (const area of areas) {
    // Nominatim returns ≤50 results per query, so large/dense areas are split
    // into tiles of ≤ ~2 km so that Korean places aren't crowded out.
    const tiles = tile(area.bbox, opts.tileDeg ?? 0.02);
    for (const q of opts.queries || CATEGORY_QUERIES) for (const bbox of tiles) {
      const exclude: number[] = [];
      for (let page = 0; page < maxPages; page++) {
        const results = await search(q, bbox, exclude);
        requests++;
        await sleep(DELAY);
        for (const r of results) {
          exclude.push(r.place_id);
          const v = toVenue(r, retrievedAt);
          if (v) out.set(v.id, v);
        }
        if (results.length < 50) break;
      }
    }
    opts.onProgress?.([...out.values()]);
    log(`  ${area.name}: ${[...out.values()].filter((v) => v.areaId === area.id).length} Korean-relevant venues (total ${out.size}, ${requests} requests)`);
  }
  // Brand / keyword sweep across each whole region catches places outside the named areas.
  if (!opts.areaIds && !opts.skipBrands) {
    for (const region of REGIONS) {
      for (const q of BRAND_QUERIES) {
        const exclude: number[] = [];
        for (let page = 0; page < 3; page++) {
          const results = await search(q, region.bbox, exclude);
          requests++;
          await sleep(DELAY);
          for (const r of results) {
            exclude.push(r.place_id);
            const v = toVenue(r, retrievedAt);
            if (v) out.set(v.id, v);
          }
          if (results.length < 50) break;
        }
      }
      log(`  ${region.name} brand sweep done (total ${out.size})`);
    }
  }
  return { venues: [...out.values()], requests };
}

function tile(b: number[], step: number): number[][] {
  const out: number[][] = [];
  const nx = Math.max(1, Math.ceil((b[2] - b[0]) / step)), ny = Math.max(1, Math.ceil((b[3] - b[1]) / step));
  const dx = (b[2] - b[0]) / nx, dy = (b[3] - b[1]) / ny;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) out.push([b[0] + i * dx, b[1] + j * dy, b[0] + (i + 1) * dx, b[1] + (j + 1) * dy]);
  return out;
}

/** Geocode a single address (used for curated organizations). */
export async function geocode(query: string): Promise<{ lat: number; lng: number; display: string; osmUrl: string } | null> {
  const p = new URLSearchParams({ q: query, format: "jsonv2", limit: "1", countrycodes: "us" });
  const res = await fetch(`${BASE}/search?${p}`, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`Nominatim ${res.status}`);
  const [r] = (await res.json()) as NomResult[];
  await sleep(DELAY);
  if (!r) return null;
  return { lat: +r.lat, lng: +r.lon, display: r.display_name, osmUrl: `https://www.openstreetmap.org/${r.osm_type}/${r.osm_id}` };
}


/** Reverse-geocode a point to its address parts (county, city, state…). */
export async function reverseAddress(lat: number, lng: number): Promise<Record<string, string> | null> {
  const p = new URLSearchParams({ lat: String(lat), lon: String(lng), format: "jsonv2", zoom: "14", addressdetails: "1" });
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(`${BASE}/reverse?${p}`, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30_000) });
      if (res.status === 429 || res.status >= 500) throw new Error(`Nominatim ${res.status}`);
      if (!res.ok) return null;
      const j = (await res.json()) as { address?: Record<string, string> };
      await sleep(DELAY);
      return j.address || null;
    } catch (e) {
      if (attempt >= 2) throw e;
      await sleep(5000 * (attempt + 1));
    }
  }
}
