# Administrator Guide

Open `/admin`. In production, enter the `ADMIN_TOKEN` value. It is kept in your browser's session storage and sent as a Bearer token.

## Tabs

### API health
Lists every integration with:
- whether it is configured (its key is present) and enabled
- its last run and last successful run
- the number of records from the last run
- the last error

**Refresh all due + curated** forces a run of every configured source and re-seeds the curated directory. **Run** on a row refreshes only that source. Progress appears in the log panel. When a run finishes, every open page updates through the update stream.

### Scoring
Sliders set the Social Activity Score weights. They are relative and normalized to 100%. The defaults follow the original specification: foot traffic 30, events 20, popularity 15, cultural relevance 15, young-adult programming 10, recurring activities 10. Saving recalculates all scores immediately.

How the score handles missing data: a component without data is left out, and the result is multiplied by `0.5 + 0.5 × coverage`. A venue with only one known signal can therefore reach at most about 57.

### Refresh
- Turn individual sources on or off, and set refresh intervals (minimum 15 minutes). Stay inside each provider's terms; see API_INTEGRATIONS.md.
- **Show moderate-activity venues on the map by default.** Otherwise the map opens with high-priority venues (60+) only.
- **Mark datasets stale after N hours.** Stale sources show an amber warning in the header.

### Coverage
Turns the D.C., New Jersey and New York regions on or off. Disabled regions drop out of maps, rankings and recommendations.

### Verification
- **Organizations.** Check each record against the organization's own website, then click *Mark verified*. Paste the organization's public iCal URL, if it has one, to pull its events automatically.
- **Venues.** *Verify* adds an "Admin-verified" provenance entry. *Hide* suppresses closed or irrelevant records. A hidden record stays hidden after later refreshes, because merges keep admin decisions.

Suggested checks before launch:
1. Every curated organization: mission, address and website are still current.
2. Each venue in the top 50 by score: still open, and correctly categorized.
3. The two curated recurring events: confirm the organizer and the usual timing.

### Duplicates
Two kinds of duplicates are merged automatically during ingestion:
- the same source record (same OSM id, for example)
- a cross-source match within 60 m whose name matches after normalization

This tab lists *near* pairs that were not merged. Choose *Keep left* or *Keep right* to merge, which moves the provenance onto the kept record and hides the other. Choose *Not a duplicate* to dismiss a pair.

### Errors & freshness
Shows how old each source's data is, compared with its interval, along with any errors. Common errors:
- `Nominatim 429` or a timeout: you exceeded the rate limit. Wait, or run your own Nominatim.
- `Ticketmaster 401`, `Yelp 401` and similar: the key is wrong or expired.
- `ICS 404`: the organization moved its calendar.

## Adding a city or neighborhood
1. In `lib/regions.ts`, add areas (id, name, region, state, center, bounding box, ZIPs). For a new metro, add a `REGIONS` entry and widen the `RegionId` type in `lib/types.ts` and the `region` CHECK in `db/schema.sql`.
2. Run:

   ```bash
   npm run ingest -- --only=osm
   ```

   To fetch new areas only:

   ```bash
   npx tsx scripts/fetch-osm.ts --areas=<ids> --out=data/new.json
   ```

   then:

   ```bash
   npm run ingest -- --only=osm --osm-file=data/new.json
   ```

3. Add organizations for the new area to `data/curated.ts`, then run:

   ```bash
   npm run ingest -- --only=curated
   ```

## Adding an organization
Add it to `CURATED_ORGS` in `data/curated.ts`:
- `id`, `name`, `category`, `region`, `mission`, `website`
- optional: `address` and `geocodeQuery`, plus the stated audience, membership and volunteer information

Then run `npm run ingest -- --only=curated`. Its address is geocoded through OSM and cached in `data/geocode-cache.json`.

## Historical analytics
Each ingestion run writes one snapshot per area (venue count, event count, area score) to `activity_history`. With the JSON store, this is the `history` array, capped at 20,000 rows. The chart under **Analytics → Area Opportunity Score over time** reads these snapshots.

## Content policy reminders
- Do not add fields or filters that describe the gender, ethnicity or age of a place's visitors. Age appears only as an organizer-published event attribute.
- Do not mark anything as *Live* unless the provider supplies a current reading and licenses its display.
