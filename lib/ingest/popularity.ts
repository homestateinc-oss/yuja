import { sameName } from "../dedupe";
import type { Venue } from "../types";
import { distanceM, nowIso, sleep } from "../util";
import { googleHoursToOsm } from "./google-discovery";

// Popularity enrichment: match existing venues against a ratings provider and
// attach rating / review count (+ phone/hours when missing). Matching requires
// a similar name within 80 m. None of these providers supply live busyness
// through their official APIs, so the results are labeled "recent", not live.

const MATCH_M = 80;
type Enriched = Pick<Venue, "id"> & Partial<Venue>;

export async function enrichGooglePlaces(venues: Venue[], apiKey: string, limit = 300): Promise<Enriched[]> {
  const out: Enriched[] = [];
  const retrievedAt = nowIso();
  for (const v of venues.slice(0, limit)) {
    const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "places.id,places.displayName,places.location,places.rating,places.userRatingCount,places.nationalPhoneNumber,places.websiteUri,places.googleMapsUri,places.regularOpeningHours.periods",
      },
      body: JSON.stringify({ textQuery: v.name, locationBias: { circle: { center: { latitude: v.lat, longitude: v.lng }, radius: 200 } }, maxResultCount: 3 }),
    });
    if (!res.ok) throw new Error(`Google Places ${res.status}`);
    const j = await res.json();
    const m = (j.places || []).find((p: any) => sameName(p.displayName?.text || "", v.name) && distanceM(v.lat, v.lng, p.location.latitude, p.location.longitude) <= MATCH_M);
    if (m) {
      out.push({
        id: v.id,
        phone: v.phone || m.nationalPhoneNumber,
        website: v.website || m.websiteUri,
        openingHours: v.openingHours || googleHoursToOsm(m.regularOpeningHours?.periods),
        popularity: { rating: m.rating, reviewCount: m.userRatingCount, provider: "Google Places", retrievedAt },
        provenance: [...v.provenance, { source: "Google Places API", sourceUrl: m.googleMapsUri, retrievedAt, status: "recent" }],
      });
    }
    await sleep(120);
  }
  return out;
}

export async function enrichYelp(venues: Venue[], apiKey: string, limit = 300): Promise<Enriched[]> {
  const out: Enriched[] = [];
  const retrievedAt = nowIso();
  for (const v of venues.slice(0, limit)) {
    const p = new URLSearchParams({ term: v.name, latitude: String(v.lat), longitude: String(v.lng), radius: "200", limit: "3" });
    const res = await fetch(`https://api.yelp.com/v3/businesses/search?${p}`, { headers: { Authorization: `Bearer ${apiKey}` } });
    if (res.status === 429) { await sleep(2000); continue; }
    if (!res.ok) throw new Error(`Yelp ${res.status}`);
    const j = await res.json();
    const m = (j.businesses || []).find((b: any) => sameName(b.name, v.name) && distanceM(v.lat, v.lng, b.coordinates.latitude, b.coordinates.longitude) <= MATCH_M);
    if (m) {
      out.push({
        id: v.id,
        phone: v.phone || m.display_phone || undefined,
        popularity: { rating: m.rating, reviewCount: m.review_count, provider: "Yelp", retrievedAt },
        provenance: [...v.provenance, { source: "Yelp Fusion API", sourceUrl: m.url, retrievedAt, status: "recent" }],
      });
    }
    await sleep(250);
  }
  return out;
}

export async function enrichFoursquare(venues: Venue[], apiKey: string, limit = 300): Promise<Enriched[]> {
  const out: Enriched[] = [];
  const retrievedAt = nowIso();
  for (const v of venues.slice(0, limit)) {
    const p = new URLSearchParams({ query: v.name, ll: `${v.lat},${v.lng}`, radius: "200", limit: "3", fields: "fsq_id,name,geocodes,rating,popularity,stats,tel,website" });
    const res = await fetch(`https://api.foursquare.com/v3/places/search?${p}`, { headers: { Authorization: apiKey, Accept: "application/json" } });
    if (!res.ok) throw new Error(`Foursquare ${res.status}`);
    const j = await res.json();
    const m = (j.results || []).find((r: any) => sameName(r.name, v.name) && distanceM(v.lat, v.lng, r.geocodes.main.latitude, r.geocodes.main.longitude) <= MATCH_M);
    if (m) {
      out.push({
        id: v.id,
        popularity: m.rating ? { rating: m.rating / 2, reviewCount: m.stats?.total_ratings, provider: "Foursquare", retrievedAt } : v.popularity,
        // Foursquare "popularity" is a 0–1 historical index; treat as historical activity, not live.
        footTraffic: v.footTraffic ?? (m.popularity != null ? { index: m.popularity, provider: "Foursquare popularity (historical)", retrievedAt, live: false } : null),
        provenance: [...v.provenance, { source: "Foursquare Places API", sourceUrl: `https://foursquare.com/v/${m.fsq_id}`, retrievedAt, status: "historical" }],
      });
    }
    await sleep(150);
  }
  return out;
}
