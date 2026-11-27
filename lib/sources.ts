import type { SourceStatus } from "./types";

// Registry of data sources. `configured` is computed from env vars at runtime;
// the rest is the default config, overridable from the admin dashboard.
// refreshMinutes are chosen to stay within each provider's terms / rate limits.

type Def = Omit<SourceStatus, "configured" | "lastRunAt" | "lastSuccessAt" | "lastError" | "recordsLastRun"> & { env: string[] };

export const SOURCE_DEFS: Def[] = [
  {
    id: "osm_nominatim", name: "OpenStreetMap (Nominatim)", kind: "venues", enabled: true, env: [],
    refreshMinutes: 7 * 24 * 60, liveCapable: false,
    docsUrl: "https://operations.osmfoundation.org/policies/nominatim/",
    notes: "Free, no key. ≤1 req/s, cached. Venue names, addresses, cuisine, hours, website. ODbL attribution required.",
  },
  {
    id: "google_places", name: "Google Places API (New)", kind: "popularity", enabled: true, env: ["GOOGLE_PLACES_API_KEY"],
    refreshMinutes: 24 * 60, liveCapable: false,
    docsUrl: "https://developers.google.com/maps/documentation/places/web-service/text-search",
    notes: "Ratings, review counts, hours, phone. The official API does NOT expose 'Popular times' or live busyness, so nothing from it is shown as live.",
  },
  {
    id: "yelp", name: "Yelp Fusion API", kind: "popularity", enabled: true, env: ["YELP_API_KEY"],
    refreshMinutes: 24 * 60, liveCapable: false,
    docsUrl: "https://docs.developer.yelp.com/docs/fusion-intro",
    notes: "Rating + review count for matched businesses. Yelp display terms require attribution and limit caching (24 h).",
  },
  {
    id: "foursquare", name: "Foursquare Places API", kind: "popularity", enabled: true, env: ["FOURSQUARE_API_KEY"],
    refreshMinutes: 24 * 60, liveCapable: false,
    docsUrl: "https://docs.foursquare.com/developer/reference/place-search",
    notes: "Popularity (0–1, historical check-in based) and rating where the plan includes them. Labeled historical, never live.",
  },
  {
    id: "ticketmaster", name: "Ticketmaster Discovery API", kind: "events", enabled: true, env: ["TICKETMASTER_API_KEY"],
    refreshMinutes: 6 * 60, liveCapable: false,
    docsUrl: "https://developer.ticketmaster.com/products-and-docs/apis/discovery-api/v2/",
    notes: "Korean / K-pop concerts and performances by region. 5,000 calls/day on the free tier.",
  },
  {
    id: "eventbrite", name: "Eventbrite API (organizer feeds)", kind: "events", enabled: true, env: ["EVENTBRITE_TOKEN", "EVENTBRITE_ORGANIZER_IDS"],
    refreshMinutes: 6 * 60, liveCapable: false,
    docsUrl: "https://www.eventbrite.com/platform/api",
    notes: "Eventbrite retired public event search in 2020; the API returns events for specific organizers. List organizer IDs of Korean-American groups in EVENTBRITE_ORGANIZER_IDS.",
  },
  {
    id: "ics_calendars", name: "Public organization calendars (iCal)", kind: "events", enabled: true, env: [],
    refreshMinutes: 12 * 60, liveCapable: false,
    docsUrl: "https://datatracker.ietf.org/doc/html/rfc5545",
    notes: "Reads iCal (.ics) feeds that organizations publish. Add feed URLs per organization in the admin dashboard or ICS_FEEDS.",
  },
  {
    id: "census_acs", name: "U.S. Census ACS 5-year (Korean alone)", kind: "demographics", enabled: true, env: [],
    refreshMinutes: 30 * 24 * 60, liveCapable: false,
    docsUrl: "https://www.census.gov/data/developers/data-sets/acs-5year.html",
    notes: "Neighborhood-level Korean-American population by ZIP (ZCTA). Key optional (CENSUS_API_KEY raises limits). Describes residents, not visitors.",
  },
  {
    id: "licensed_mobility", name: "Licensed foot-traffic provider", kind: "popularity", enabled: false, env: ["FOOT_TRAFFIC_PROVIDER", "FOOT_TRAFFIC_API_KEY"],
    refreshMinutes: 60, liveCapable: true,
    docsUrl: "https://docs.safegraph.com/ (or Placer.ai / BestTime.app — any licensed provider)",
    notes: "Not configured by default. When a licensed aggregated-mobility feed is connected, its readings replace the venue-density proxy and may be labeled live if the provider says so.",
  },
];

export function sourceConfigured(def: Def) {
  return def.env.every((k) => !!process.env[k]);
}
