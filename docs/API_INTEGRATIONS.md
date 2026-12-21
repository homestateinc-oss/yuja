# API Integration Guide

All keys are **server-side environment variables**. They are read only in API routes, ingestion and the scheduler, and are never sent to the browser. Any source without its key is skipped, and the admin dashboard marks it "missing key".

| Source | Env vars | Provides | Default refresh | Shown as |
|---|---|---|---|---|
| OpenStreetMap (Nominatim) | `NOMINATIM_USER_AGENT` (recommended) | Venue name, address, coordinates, cuisine, hours, website, phone | 7 days | Recent |
| Google Places API (New) | `GOOGLE_PLACES_API_KEY` | Rating, review count, phone, website | 24 h | Recent |
| Yelp Fusion | `YELP_API_KEY` | Rating, review count, phone | 24 h | Recent |
| Foursquare Places | `FOURSQUARE_API_KEY` | Rating, historical popularity index | 24 h | Historical |
| Ticketmaster Discovery | `TICKETMASTER_API_KEY` | Korean / K-pop concerts and performances | 6 h | Recent |
| Eventbrite | `EVENTBRITE_TOKEN`, `EVENTBRITE_ORGANIZER_IDS` | Events from listed organizers | 6 h | Recent |
| Organization iCal feeds | `ICS_FEEDS` or a per-org URL set in Admin | Organization calendars | 12 h | Recent |
| U.S. Census ACS 5-year | `CENSUS_API_KEY` (optional) | Korean-alone residents by ZIP (ZCTA) | 30 days | Recent (residents, not visitors) |
| Licensed foot traffic | `FOOT_TRAFFIC_PROVIDER`, `FOOT_TRAFFIC_API_KEY` | Venue busyness | provider-dependent | Live only if the provider says so |

## OpenStreetMap / Nominatim (no key)

- **Terms:** https://operations.osmfoundation.org/policies/nominatim/. No more than 1 request per second, an identifying User-Agent, cached results, and no heavy bulk use. The ingester waits 1.1 s between requests and refreshes weekly.
- **Attribution:** "© OpenStreetMap contributors, ODbL" is shown on the map and in every venue's source list.
- **How venues are found:** for each area, category searches (restaurant, cafe, bakery, supermarket, karaoke, bar, church, community centre, fitness, dance) run inside the area's bounding box. Large areas are split into tiles of about 2 km so the 50-result limit doesn't hide places. A region-wide sweep then looks for Korean brands. A result is kept only if `lib/relevance.ts` finds a Korean signal: a Hangul name, `cuisine=korean`, a known Korean brand, or a Korean keyword in the name. The reason is stored and displayed.
- **For heavy use**, run your own Nominatim or Overpass instance and set `NOMINATIM_URL`.

## Google Places API (New)

1. In Google Cloud Console, create a project and enable **Places API (New)**.
2. Create an API key and restrict it to Places API (New) and your server's IP.
3. Set `GOOGLE_PLACES_API_KEY`.

**Discovery (finds new businesses).** `lib/ingest/google-discovery.ts` runs Text Search for
11 Korean queries ("Korean restaurant", "Korean BBQ", "Korean karaoke noraebang", "Korean church", …)
restricted to each area's bounding box, 20 results per page, up to 2 pages. A result is kept only
if Google types it `korean_restaurant` or its name carries a Korean signal (Hangul, brand, keyword);
permanently closed places are dropped. New places merge with OSM records (same name within 60 m).
At most 27 areas × 11 queries × 2 pages ≈ 600 calls per full run.

- Locally: `GOOGLE_PLACES_API_KEY=… npx tsx scripts/fetch-google.ts` writes `data/google-venues.json`
  (gitignored), which `npm run build` / `npm run ingest -- --google-file=data/google-venues.json` merge.
- On Vercel: set `GOOGLE_PLACES_API_KEY` and `GOOGLE_DISCOVERY_AT_BUILD=1`; every deploy then
  re-runs discovery (and costs those calls again).

**Terms.** Google Maps Platform terms forbid redistributing Places content or caching it long term
(place IDs excepted). Never commit Google results (this repo is public); refresh them regularly.

**Ratings (enrichment).** The ingester also runs a Text Search near each non-Google venue (200 m bias). It accepts a match only when the name is similar and the place is within 80 m. Field mask: `id, displayName, location, rating, userRatingCount, nationalPhoneNumber, websiteUri, googleMapsUri, regularOpeningHours`. **Note:** the official API does not return "Popular times" or live busyness, and this app does not scrape them.

## Yelp Fusion

1. Create an app at https://www.yelp.com/developers/v3/manage_app.
2. Set `YELP_API_KEY`.

Business Search within 200 m, with the same matching rule. Yelp's display terms require attribution (a link to the business page is stored in provenance) and limit caching to 24 h, so the default refresh is 24 h.

## Foursquare Places

1. Create a project at https://foursquare.com/developers and generate a Places API key.
2. Set `FOURSQUARE_API_KEY`.

When your plan includes `popularity`, it is stored as a **historical** index (`live: false`) and used for the foot-traffic component in place of the density stand-in.

## Ticketmaster Discovery API

1. Register at https://developer.ticketmaster.com. The Consumer Key is your API key.
2. Set `TICKETMASTER_API_KEY`.

The ingester searches the keywords "Korean", "K-pop" and "Korea" within 20–40 miles of each region's center (free tier: 5,000 calls per day, 5 per second). Age range is taken only from Ticketmaster's `ageRestrictions` or from the published event text.

## Eventbrite

Eventbrite removed public event search in 2020. The integration reads **events from specific organizers**:

1. Create a private token at https://www.eventbrite.com/platform/api-keys.
2. Find each organizer's ID; it's the number at the end of the organizer page URL.
3. Set `EVENTBRITE_TOKEN` and `EVENTBRITE_ORGANIZER_IDS=123,456`.

## Meetup

Meetup's API is GraphQL and requires OAuth and a Pro account, so it is **not integrated**. If you have authorized access, add a module in `lib/ingest/` that returns `KEvent[]` and register it in `lib/sources.ts` and `lib/ingest/run.ts`. The iCal path is also an option, since many Meetup groups expose an `.ics` link.

## Organization iCal feeds

Many organizations publish an `.ics` calendar through Google Calendar, WordPress event plugins or Squarespace. Paste the URL into **Admin → Verification → iCal feed URL** for that organization, or list feeds in `ICS_FEEDS`. Events inherit the organization's location when the feed has no `GEO` field.

## U.S. Census ACS

No key is needed for light use; `CENSUS_API_KEY` raises the limits (https://api.census.gov/data/key_signup.html). The ingester looks up the "Korean" variable of table **B02015** by its label, so a renumbered table does not silently return the wrong group, and queries the ZCTAs listed for each area in `lib/regions.ts`. The value describes **residents of a neighborhood**. It feeds only the area-level "cultural & community relevance" component and is never shown as describing who visits a venue.

## Licensed foot traffic (optional)

The app works without it. To add one (for example SafeGraph/Advan, Placer.ai or BestTime.app), check that your license allows displaying the data, then:

1. Implement `lib/ingest/foottraffic.ts` returning `{ id, footTraffic: { index: 0–1, provider, retrievedAt, live } }` for matched venues.
2. Call it from `runIngest` under the `licensed_mobility` source id, and enable that source in `lib/sources.ts`.
3. Set `live: true` only if the provider states the value is a current reading. The UI then shows it as **Live**.

## Adding any new source

1. Add an entry to `SOURCE_DEFS` in `lib/sources.ts` with its env vars, refresh interval and `liveCapable`.
2. Write `lib/ingest/<name>.ts` that returns normalized `Venue`, `KEvent` or partial-enrichment records **with provenance**.
3. Wire it into `runIngest` with `runSource(db, "<id>", log, fn)`. That gives you error capture, timestamps and admin health reporting automatically.
