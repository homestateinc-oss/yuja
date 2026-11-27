# K-Social Radar

A map and directory of Korean-American cultural, social, professional and community activity across the **Washington, D.C. metro**, **New Jersey** and **New York City**. It shows where activity happens, when it is most active, and the source behind each value.

> **Scope.** Scores describe the public activity and cultural relevance of **places, organizations and events**. The app does not estimate, and must not be presented as estimating, the ethnicity, gender or age of the people at a place. Age information appears only when an event organizer publishes it (for example "21+" or "young professionals").

## What's in the MVP

| Area | What it does |
|---|---|
| **Live Map** (`/map`) | MapLibre map with clustered, clickable markers colored by Social Activity Score. You can filter by category, region, score threshold (high priority by default, with moderate optional) and search. You can also color markers by estimated activity for a chosen day and time. Clicking a marker opens a panel with address, website, phone, hours, events, popularity, score breakdown, weekly heatmap, sources and timestamps. |
| **Region dashboards** (`/region/dc`, `/nj`, `/ny`) | Each has a map, area ranking, weekly heatmap, recommendations and top venues. |
| **Korean Businesses** (`/businesses`) | Searchable, sortable directory. You can filter by state, city/neighborhood, ZIP, category, score, cultural relevance, day, time and distance from you. |
| **Organizations** (`/organizations`) | Nonprofit, cultural, professional, civic and volunteer organizations, each with its mission, website, audience (as the organization states it), membership and volunteer info, and upcoming events. |
| **Events** (`/events`) | List, calendar and map views. You can filter by free or paid, by event type, and by organizer-stated age range. |
| **Weekly Activity** (`/weekly`) | 7×5 heatmaps for each region, area and category, with busiest days and times and the top venues for any time slot. |
| **Area Rankings** (`/rankings`) | An Area Opportunity Score built from 8 components, each with its raw value, normalized value, data status and basis. |
| **Analytics** (`/analytics`) | Database composition, score distribution, data coverage per component, records per source, and area trends from preserved history snapshots. |
| **Recommendations** | Plain-English requests such as "Best places Friday evening in Northern Virginia". Each result explains why it was suggested and marks which parts are current data and which are estimates. |
| **Admin** (`/admin`) | API health, a manual refresh button, refresh intervals, scoring weights, region coverage, verification, duplicate management, and error and freshness monitoring. |
| **Auto-update** | A Server-Sent Events stream (`/api/stream`) re-renders pages when new data lands. The header shows stale-data and source-error warnings. |

## Data honesty rules (built in)

Every record carries **provenance**: the source, a link, the license, a retrieval timestamp and a **data status**:

- `Live`: used only when a provider supplies a current reading and allows it to be displayed. **None of the default sources do**, so nothing is shown as live out of the box.
- `Recent`: fetched from a source within its refresh window.
- `Historical`: a recurring event or a historical pattern.
- `Estimate`: produced by this app's model. Examples are the weekly patterns and the venue-density stand-in used for foot traffic.
- `Unverified`: seeded but not yet confirmed by an administrator.
- `No data`: no source provides the value.

Missing data is never filled in. A score component with no data is left out, and the score is discounted by how much of the weight has data behind it (see `lib/scoring.ts`).

## Quick start

```bash
npm install
```

```bash
cp .env.example .env.local
```

Load real data: OpenStreetMap venues (free, no key), the curated organization directory, and every API that has a key set:

```bash
npm run ingest
```

```bash
npm run dev
```

To run the logic self-tests (opening hours, relevance, dedupe, scoring, recommendation parsing):

```bash
npm run selftest
```

Then open http://localhost:3000. The admin dashboard is at `/admin`. It is open in development and requires `ADMIN_TOKEN` in production.

`npm run ingest` sends about 400 requests to Nominatim, at no more than one per second, which takes about 8 minutes. To load venues from a dump you already fetched, run:

```bash
npm run ingest -- --osm-file=data/osm-venues.json
```

To use PostgreSQL and PostGIS instead of the zero-setup JSON store:

```bash
export DATABASE_URL=postgres://user:pass@host:5432/ksr
```

```bash
npm run db:migrate
```

```bash
npm run db:sync
```

`db:sync` copies a locally ingested `data/db.json` into Postgres; after that, all reads and writes go to Postgres.

## Project layout

```
app/                 Next.js App Router pages + API routes (app/api/*)
components/          Map, detail panel, heatmap, explorers, admin dashboard
lib/
  types.ts           Domain model (Venue, Organization, KEvent, Provenance, DataStatus…)
  regions.ts         Regions & areas (add cities here)
  relevance.ts       Rule-based Korean cultural relevance (explainable)
  scoring.ts         Social Activity Score + Area Opportunity Score
  patterns.ts        Weekly pattern model + opening-hours parser
  recommend.ts       Recommendation engine (NL parsing + explanations)
  dedupe.ts          Duplicate detection & merge
  sources.ts         Data-source registry (refresh intervals, live capability)
  ingest/            Nominatim, Google Places, Yelp, Foursquare, Ticketmaster,
                     Eventbrite, iCal, Census ACS ingesters + orchestrator
  store/             JSON store and PostgreSQL/PostGIS store (same interface)
data/curated.ts      Seed organizations, campuses, recurring events
db/schema.sql        PostGIS schema
docs/                API integrations, deployment, admin guide, database
scripts/             ingest, db:migrate, db:sync, fetch-osm
```

## Documentation

- [docs/API_INTEGRATIONS.md](docs/API_INTEGRATIONS.md): each data source, how to get a key, rate limits and what is shown
- [docs/DATABASE.md](docs/DATABASE.md): the schema and the reasons behind it
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): Vercel + Supabase, Docker or VM, scheduling
- [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md): verification, duplicates, weights, adding cities

## Known limitations

- **No live foot traffic out of the box.** Google's official Places API does not expose "Popular times". Live busyness requires a licensed provider (see `licensed_mobility` in `lib/sources.ts`). Until one is connected, the foot-traffic component uses a clearly labeled density stand-in.
- **OpenStreetMap coverage varies.** Some Korean districts are under-mapped in OSM; Palisades Park is one example. Adding a Google Places or Yelp key enriches matched venues. Administrators can hide records that are closed or not relevant.
- **Curated organizations and recurring events start out unverified.** An administrator should confirm them against each organization's website before launch.
- Eventbrite retired public event search in 2020, so the integration reads events for organizer IDs you list.
