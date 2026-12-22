import { AREAS, regionFor, areaFor } from "../regions";
import { koreanRelevance } from "../relevance";
import type { Venue, VenueCategory } from "../types";
import { nowIso, sleep } from "../util";

// Venue DISCOVERY via Google Places Text Search (New). OpenStreetMap only knows
// places volunteers have mapped; Google covers nearly every business. Results are
// kept only when Google itself types the place as Korean (korean_restaurant) or
// its name carries a Korean signal (Hangul, Korean brand or keyword).
//
// Google Maps Platform terms: Places content may not be redistributed or cached
// long term (place IDs excepted). So results are written only to the runtime
// store / a gitignored file, never committed, and should be refreshed regularly.

const ENDPOINT = "https://places.googleapis.com/v1/places:searchText";
const FIELDS = [
  "places.id", "places.displayName", "places.formattedAddress", "places.location", "places.types",
  "places.primaryType", "places.businessStatus", "places.rating", "places.userRatingCount",
  "places.nationalPhoneNumber", "places.websiteUri", "places.googleMapsUri", "places.regularOpeningHours.periods",
  "nextPageToken",
].join(",");

export const DISCOVERY_QUERIES = [
  "Korean restaurant",
  "Korean BBQ",
  "Korean fried chicken",
  "Korean bakery cafe",
  "Korean dessert bingsu",
  "Korean supermarket",
  "Korean karaoke noraebang",
  "Korean pocha bar",
  "Korean late night restaurant",
  "Korean church",
  "Korean beauty salon",
  "Korean spa",
];

const TYPE_TO_CATEGORY: [RegExp, VenueCategory][] = [
  [/karaoke/, "karaoke"],
  [/church|place_of_worship/, "church"],
  [/bakery|cafe|coffee|dessert|tea_house|ice_cream/, "cafe_bakery"],
  [/supermarket|grocery|market|food_store/, "market"],
  [/bar|pub|night_club|wine/, "bar_lounge"],
  [/restaurant|meal_|food/, "restaurant"],
  [/beauty|hair|nail|spa|cosmetics|clothing|store|shopping/, "shopping"],
  [/gym|fitness|yoga|sports/, "fitness"],
  [/school/, "language_school"],
];

function categoryFor(primary: string | undefined, types: string[]): VenueCategory {
  for (const t of [primary, ...types].filter(Boolean) as string[]) {
    for (const [re, cat] of TYPE_TO_CATEGORY) if (re.test(t)) return cat;
  }
  return "other";
}

interface GPlace {
  id: string; displayName?: { text: string }; formattedAddress?: string; location: { latitude: number; longitude: number };
  types?: string[]; primaryType?: string; businessStatus?: string; rating?: number; userRatingCount?: number;
  nationalPhoneNumber?: string; websiteUri?: string; googleMapsUri?: string;
  regularOpeningHours?: { periods?: GPeriod[] };
}
interface GPeriod { open: { day: number; hour: number; minute: number }; close?: { day: number; hour: number; minute: number } }

/** Google opening-hour periods → OSM opening_hours string (the format the pattern model reads). */
export function googleHoursToOsm(periods?: GPeriod[]): string | undefined {
  if (!periods?.length) return undefined;
  if (periods.length === 1 && !periods[0].close) return "24/7"; // Google's encoding of always open
  const KEYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]; // Google: 0 = Sunday
  const hm = (t: { hour: number; minute: number }) => `${String(t.hour).padStart(2, "0")}:${String(t.minute).padStart(2, "0")}`;
  const byDay = new Map<number, string[]>();
  for (const p of periods) {
    if (!p.close) continue;
    byDay.set(p.open.day, [...(byDay.get(p.open.day) || []), `${hm(p.open)}-${hm(p.close)}`]);
  }
  const order = [1, 2, 3, 4, 5, 6, 0]; // Mo..Su
  return order.map((d) => `${KEYS[d]} ${byDay.get(d)?.join(",") || "off"}`).join("; ");
}

function toVenue(p: GPlace, retrievedAt: string): Venue | null {
  const name = p.displayName?.text?.trim();
  if (!name || p.businessStatus === "CLOSED_PERMANENTLY") return null;
  const types = p.types || [];
  const lat = p.location.latitude, lng = p.location.longitude;
  const region = regionFor(lng, lat);
  if (!region) return null;
  const typedKorean = p.primaryType === "korean_restaurant" || types.includes("korean_restaurant");
  const rel = typedKorean
    ? { score: 0.9, reason: "Google Places type: korean_restaurant" }
    : koreanRelevance(name, {});
  if (!rel || rel.score < 0.7) return null;
  const addr = p.formattedAddress?.replace(/, USA$/, "");
  const parts = addr?.split(",").map((s) => s.trim()) || [];
  const stateZip = parts.at(-1)?.match(/^([A-Z]{2})\s+(\d{5})/);
  return {
    id: `gpl-${p.id}`,
    name,
    category: categoryFor(p.primaryType, types),
    region,
    areaId: areaFor(lng, lat, region)?.id,
    address: addr,
    city: parts.length >= 3 ? parts.at(-2) : undefined,
    state: stateZip?.[1],
    zip: stateZip?.[2],
    lat, lng,
    website: p.websiteUri,
    phone: p.nationalPhoneNumber,
    openingHours: googleHoursToOsm(p.regularOpeningHours?.periods),
    cuisine: typedKorean ? "korean" : undefined,
    relevanceReason: rel.reason,
    koreanRelevance: rel.score,
    youngAdultProgramming: null,
    popularity: p.rating != null ? { rating: p.rating, reviewCount: p.userRatingCount, provider: "Google Places", retrievedAt } : null,
    footTraffic: null,
    provenance: [{ source: "Google Places API", sourceUrl: p.googleMapsUri, license: "Google Maps Platform terms (not redistributable)", retrievedAt, status: "recent" }],
    verified: false,
    firstSeen: retrievedAt,
    lastUpdated: retrievedAt,
  };
}

export async function discoverGooglePlaces(opts: {
  apiKey: string;
  areaIds?: string[];
  queries?: string[];
  maxPages?: number; // Google returns ≤20 per page, ≤3 pages
  log?: (s: string) => void;
}): Promise<{ venues: Venue[]; requests: number }> {
  const log = opts.log || console.log;
  const retrievedAt = nowIso();
  const out = new Map<string, Venue>();
  let requests = 0;
  const areas = AREAS.filter((a) => !opts.areaIds || opts.areaIds.includes(a.id));
  for (const area of areas) {
    const [w, s, e, n] = area.bbox;
    for (const q of opts.queries || DISCOVERY_QUERIES) {
      let pageToken: string | undefined;
      for (let page = 0; page < (opts.maxPages ?? 2); page++) {
        const body: Record<string, unknown> = {
          textQuery: q,
          pageSize: 20,
          locationRestriction: { rectangle: { low: { latitude: s, longitude: w }, high: { latitude: n, longitude: e } } },
        };
        if (pageToken) body.pageToken = pageToken;
        const res = await fetch(ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Goog-Api-Key": opts.apiKey, "X-Goog-FieldMask": FIELDS },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(30_000),
        });
        requests++;
        if (res.status === 429) { await sleep(5000); page--; continue; }
        if (!res.ok) throw new Error(`Google Places ${res.status}: ${(await res.text()).slice(0, 300)}`);
        const j = (await res.json()) as { places?: GPlace[]; nextPageToken?: string };
        for (const p of j.places || []) {
          const v = toVenue(p, retrievedAt);
          if (v) out.set(v.id, v);
        }
        pageToken = j.nextPageToken;
        if (!pageToken) break;
        await sleep(300);
      }
    }
    log(`  ${area.name}: ${[...out.values()].filter((v) => v.areaId === area.id).length} Korean venues from Google (total ${out.size}, ${requests} requests)`);
  }
  return { venues: [...out.values()], requests };
}
